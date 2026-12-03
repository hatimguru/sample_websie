import { Injectable } from '@nestjs/common';
import type { z } from 'zod';
import { inviteUserSchema, updateUserSchema, UserDto } from '@masar/shared';
import { AuditService, RequestMeta } from '../audit/audit.service';
import { takenError } from '../auth/auth.service';
import type { AuthContext } from '../auth/auth.types';
import { CodeService } from '../auth/code.service';
import { SessionService } from '../auth/session.service';
import { AppError } from '../common/errors';
import { toUserDto } from '../common/mappers';
import { TenantDb } from '../db/database';

const ownerOnly = () => new AppError(403, 'owner_only', 'Only an owner can grant or change the owner role');

/** ACC-07: the company's users. All queries run under row-level security. */
@Injectable()
export class UsersService {
  constructor(
    private readonly tenantDb: TenantDb,
    private readonly codes: CodeService,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
  ) {}

  list(auth: AuthContext): Promise<UserDto[]> {
    return this.tenantDb.run(auth.tenant.id, async (trx) => {
      const rows = await trx.selectFrom('users').selectAll().orderBy('created_at', 'asc').execute();
      return rows.map(toUserDto);
    });
  }

  async invite(auth: AuthContext, input: z.output<typeof inviteUserSchema>, meta: RequestMeta): Promise<UserDto> {
    if (input.role === 'owner' && auth.user.role !== 'owner') throw ownerOnly();
    try {
      const { user, send } = await this.tenantDb.run(auth.tenant.id, async (trx) => {
        const user = await trx
          .insertInto('users')
          .values({
            tenant_id: auth.tenant.id,
            name: input.name,
            email: input.email ?? null,
            mobile: input.mobile ?? null,
            password_hash: null,
            role: input.role,
            locale: input.locale,
            invited_by: auth.user.id,
          })
          .returningAll()
          .executeTakeFirstOrThrow();
        await this.audit.record(trx, {
          tenantId: auth.tenant.id,
          actorUserId: auth.user.id,
          action: 'user.invited',
          entityType: 'user',
          entityId: user.id,
          after: { name: user.name, email: user.email, mobile: user.mobile, role: user.role },
          meta,
        });
        const send = await this.codes.issueLinkToken(trx, user, 'invite', auth.tenant.name);
        return { user, send };
      });
      await send();
      return toUserDto(user);
    } catch (error) {
      throw takenError(error) ?? error;
    }
  }

  async resendInvite(auth: AuthContext, userId: string): Promise<void> {
    const send = await this.tenantDb.run(auth.tenant.id, async (trx) => {
      const user = await trx.selectFrom('users').selectAll().where('id', '=', userId).executeTakeFirst();
      if (!user) throw AppError.notFound('User');
      if (user.status !== 'invited') throw new AppError(409, 'validation_failed', 'This user has already activated their account');
      return this.codes.issueLinkToken(trx, user, 'invite', auth.tenant.name);
    });
    await send();
  }

  update(auth: AuthContext, userId: string, input: z.output<typeof updateUserSchema>, meta: RequestMeta): Promise<UserDto> {
    return this.tenantDb.run(auth.tenant.id, async (trx) => {
      const target = await trx.selectFrom('users').selectAll().where('id', '=', userId).forUpdate().executeTakeFirst();
      if (!target) throw AppError.notFound('User');

      const changesAccess = input.role !== undefined || input.status !== undefined;
      if (changesAccess && target.id === auth.user.id) {
        throw new AppError(409, 'cannot_change_self', 'You cannot change your own role or status');
      }
      const touchesOwner = target.role === 'owner' || input.role === 'owner';
      if (changesAccess && touchesOwner && auth.user.role !== 'owner') throw ownerOnly();
      if (input.status === 'active' && target.status === 'invited') {
        throw new AppError(409, 'validation_failed', 'An invited user becomes active by accepting the invitation');
      }

      const losesOwnership =
        target.role === 'owner' && target.status === 'active' && ((input.role && input.role !== 'owner') || input.status === 'disabled');
      if (losesOwnership) {
        const others = await trx
          .selectFrom('users')
          .select('id')
          .where('role', '=', 'owner')
          .where('status', '=', 'active')
          .where('id', '!=', target.id)
          .forUpdate()
          .execute();
        if (others.length === 0) throw new AppError(409, 'last_owner', 'A company must keep at least one active owner');
      }

      const updated = await trx
        .updateTable('users')
        .set({ name: input.name, role: input.role, status: input.status })
        .where('id', '=', target.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      if (input.status === 'disabled') await this.sessions.revokeAllForUser(trx, target.id);

      const pick = (u: typeof target) => ({ name: u.name, role: u.role, status: u.status });
      await this.audit.record(trx, {
        tenantId: auth.tenant.id,
        actorUserId: auth.user.id,
        action: 'user.updated',
        entityType: 'user',
        entityId: target.id,
        before: pick(target),
        after: pick(updated),
        meta,
      });
      return toUserDto(updated);
    });
  }
}
