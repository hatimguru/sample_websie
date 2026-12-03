import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import {
  COUNTRIES,
  loginSchema,
  MeDto,
  normalizeMobile,
  permissionsFor,
  setPasswordWithTokenSchema,
  signupSchema,
} from '@masar/shared';
import { AuditService, RequestMeta } from '../audit/audit.service';
import { AppError } from '../common/errors';
import { toTenantDto, toUserDto } from '../common/mappers';
import { SystemDb, uniqueViolation } from '../db/database';
import type { TenantRow, UserRow } from '../db/types';
import type { AuthContext } from './auth.types';
import { CodeService, WrongCodeError } from './code.service';
import { hashPassword, verifyPassword } from './crypto';
import { SessionService } from './session.service';

const TRIAL_DAYS = 14;

export function toMe(user: UserRow, tenant: TenantRow): MeDto {
  return { user: toUserDto(user), tenant: toTenantDto(tenant), permissions: [...permissionsFor(user.role)] };
}

export function takenError(error: unknown): AppError | null {
  const constraint = uniqueViolation(error);
  if (constraint === 'users_email_key') return new AppError(409, 'email_taken', 'This email is already registered', { email: 'email_taken' });
  if (constraint === 'users_mobile_key') return new AppError(409, 'mobile_taken', 'This mobile number is already registered', { mobile: 'mobile_taken' });
  return null;
}

/**
 * Sign-up, login and credential recovery. These run before a tenant is known, so they
 * use the system connection; everything after login goes through TenantDb.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly system: SystemDb,
    private readonly sessions: SessionService,
    private readonly codes: CodeService,
    private readonly audit: AuditService,
  ) {}

  /** ACC-01: creates the company on a trial with its owner, and signs the owner in. */
  async signup(input: z.output<typeof signupSchema>, meta: RequestMeta) {
    const passwordHash = await hashPassword(input.password);
    const country = COUNTRIES[input.country];
    try {
      const result = await this.system.db.transaction().execute(async (trx) => {
        const tenant = await trx
          .insertInto('tenants')
          .values({
            name: input.companyName,
            legal_name: null,
            cr_number: null,
            vat_number: null,
            address: null,
            brand_color: null,
            country: input.country,
            currency: country.currency,
            timezone: country.timezone,
            default_locale: input.locale,
            mode: input.mode,
            trial_ends_at: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000),
          })
          .returningAll()
          .executeTakeFirstOrThrow();
        const user = await trx
          .insertInto('users')
          .values({
            tenant_id: tenant.id,
            name: input.ownerName,
            email: input.email,
            mobile: input.mobile,
            password_hash: passwordHash,
            role: 'owner',
            status: 'active',
            locale: input.locale,
            invited_by: null,
            last_login_at: new Date(),
          })
          .returningAll()
          .executeTakeFirstOrThrow();
        await this.audit.record(trx, {
          tenantId: tenant.id,
          actorUserId: user.id,
          action: 'tenant.created',
          entityType: 'tenant',
          entityId: tenant.id,
          after: { name: tenant.name, mode: tenant.mode, country: tenant.country },
          meta,
        });
        const sendCode = await this.codes.issueMobileCode(trx, user);
        const token = await this.sessions.create(trx, user, meta);
        return { tenant, user, token, sendCode };
      });
      await result.sendCode();
      return { me: toMe(result.user, result.tenant), token: result.token };
    } catch (error) {
      throw takenError(error) ?? error;
    }
  }

  /** ACC-03: email or mobile with password. */
  async login(input: z.output<typeof loginSchema>, meta: RequestMeta) {
    const db = this.system.db;
    const user = await this.findByIdentifier(input.identifier);
    const passwordOk = await verifyPassword(input.password, user?.password_hash ?? null);

    if (!user || !passwordOk) {
      if (user) {
        await this.audit.record(db, { tenantId: user.tenant_id, actorUserId: user.id, action: 'auth.login_failed', meta });
      }
      throw new AppError(401, 'invalid_credentials', 'Incorrect email, mobile or password');
    }
    if (user.status !== 'active') throw new AppError(403, 'account_disabled', 'This account is disabled');
    const tenant = await db.selectFrom('tenants').selectAll().where('id', '=', user.tenant_id).executeTakeFirstOrThrow();
    if (tenant.status === 'suspended' || tenant.status === 'closed') {
      throw new AppError(403, 'tenant_suspended', 'This company account is suspended');
    }

    return db.transaction().execute(async (trx) => {
      const updated = await trx
        .updateTable('users')
        .set({ last_login_at: new Date() })
        .where('id', '=', user.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      await this.audit.record(trx, { tenantId: user.tenant_id, actorUserId: user.id, action: 'auth.login', meta });
      const token = await this.sessions.create(trx, user, meta);
      return { me: toMe(updated, tenant), token };
    });
  }

  async logout(auth: AuthContext): Promise<void> {
    await this.sessions.revoke(this.system.db, auth.sessionId);
  }

  async resendMobileCode(auth: AuthContext): Promise<void> {
    if (auth.user.mobile_verified_at) return;
    const send = await this.system.db.transaction().execute((trx) => this.codes.issueMobileCode(trx, auth.user));
    await send();
  }

  async verifyMobile(auth: AuthContext, code: string, meta: RequestMeta): Promise<MeDto> {
    if (auth.user.mobile_verified_at) return toMe(auth.user, auth.tenant);
    const user = await this.system.db.transaction().execute(async (trx) => {
        try {
          await this.codes.checkMobileCode(trx, auth.user.id, code);
        } catch (error) {
          if (error instanceof WrongCodeError) return null; // commit the attempt counter
          throw error;
        }
        await this.audit.record(trx, { tenantId: auth.tenant.id, actorUserId: auth.user.id, action: 'user.mobile_verified', meta });
        return trx
          .updateTable('users')
          .set({ mobile_verified_at: new Date() })
          .where('id', '=', auth.user.id)
          .returningAll()
          .executeTakeFirstOrThrow();
      });
    if (!user) throw new AppError(400, 'invalid_code', 'Incorrect code');
    return toMe(user, auth.tenant);
  }

  /** Always succeeds from the caller's point of view, so accounts cannot be probed. */
  async forgotPassword(identifier: string): Promise<void> {
    const user = await this.findByIdentifier(identifier);
    if (!user || user.status !== 'active') return;
    const tenant = await this.system.db.selectFrom('tenants').select('name').where('id', '=', user.tenant_id).executeTakeFirstOrThrow();
    const send = await this.system.db.transaction().execute((trx) => this.codes.issueLinkToken(trx, user, 'reset_password', tenant.name));
    await send();
  }

  /** Completes a password reset or an invitation, then signs the user in. */
  async setPasswordWithToken(
    purpose: 'invite' | 'reset_password',
    input: z.output<typeof setPasswordWithTokenSchema>,
    meta: RequestMeta,
  ) {
    const passwordHash = await hashPassword(input.password);
    return this.system.db.transaction().execute(async (trx) => {
      const user = await this.codes.redeemLinkToken(trx, input.token, purpose);
      if (user.status === 'disabled') throw new AppError(403, 'account_disabled', 'This account is disabled');
      const tenant = await trx.selectFrom('tenants').selectAll().where('id', '=', user.tenant_id).executeTakeFirstOrThrow();
      const updated = await trx
        .updateTable('users')
        .set({ password_hash: passwordHash, status: 'active', last_login_at: new Date() })
        .where('id', '=', user.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      // Anyone holding an old session must sign in again with the new password.
      await this.sessions.revokeAllForUser(trx, user.id);
      await this.audit.record(trx, {
        tenantId: user.tenant_id,
        actorUserId: user.id,
        action: purpose === 'invite' ? 'user.invite_accepted' : 'auth.password_reset',
        entityType: 'user',
        entityId: user.id,
        meta,
      });
      const token = await this.sessions.create(trx, user, meta);
      return { me: toMe(updated, tenant), token };
    });
  }

  private async findByIdentifier(identifier: string): Promise<UserRow | undefined> {
    const query = this.system.db.selectFrom('users').selectAll();
    if (identifier.includes('@')) return query.where('email', '=', identifier.toLowerCase()).executeTakeFirst();
    const mobile = normalizeMobile(identifier);
    return mobile ? query.where('mobile', '=', mobile).executeTakeFirst() : undefined;
  }
}
