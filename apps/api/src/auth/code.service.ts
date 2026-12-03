import { Inject, Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import { AppError } from '../common/errors';
import { Notifier } from '../common/notifier';
import { CONFIG, Config } from '../config';
import type { CodePurpose, DB, UserRow } from '../db/types';
import { newNumericCode, newToken, sha256 } from './crypto';
import { MESSAGES } from './messages';

const MAX_CODE_ATTEMPTS = 5;
const TTL_MS: Record<CodePurpose, number> = {
  verify_mobile: 10 * 60 * 1000,
  reset_password: 60 * 60 * 1000,
  invite: 7 * 24 * 60 * 60 * 1000,
};

/**
 * Short numeric codes (typed by the user, bound to their account) and long link tokens
 * (invites and password resets). Only hashes are stored; issuing a new one cancels
 * earlier ones of the same purpose.
 */
@Injectable()
export class CodeService {
  constructor(
    private readonly notifier: Notifier,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  private async issue(trx: Kysely<DB>, user: UserRow, purpose: CodePurpose, secret: string, hash: string) {
    await trx
      .updateTable('one_time_codes')
      .set({ consumed_at: new Date() })
      .where('user_id', '=', user.id)
      .where('purpose', '=', purpose)
      .where('consumed_at', 'is', null)
      .execute();
    await trx
      .insertInto('one_time_codes')
      .values({
        tenant_id: user.tenant_id,
        user_id: user.id,
        purpose,
        code_hash: hash,
        expires_at: new Date(Date.now() + TTL_MS[purpose]),
      })
      .execute();
    return secret;
  }

  /** Returns a function that sends the message; call it after the transaction commits. */
  async issueMobileCode(trx: Kysely<DB>, user: UserRow): Promise<() => Promise<void>> {
    const code = newNumericCode();
    await this.issue(trx, user, 'verify_mobile', code, sha256(`${user.id}:${code}`));
    return () =>
      user.mobile
        ? this.notifier.send({ channel: 'sms', to: user.mobile, text: MESSAGES.verifyMobile[user.locale](code) })
        : Promise.resolve();
  }

  async checkMobileCode(trx: Kysely<DB>, userId: string, code: string): Promise<void> {
    const row = await trx
      .selectFrom('one_time_codes')
      .selectAll()
      .where('user_id', '=', userId)
      .where('purpose', '=', 'verify_mobile')
      .where('consumed_at', 'is', null)
      .orderBy('created_at', 'desc')
      .forUpdate()
      .executeTakeFirst();
    if (!row) throw new AppError(400, 'invalid_code', 'No active code. Request a new one.');
    if (row.expires_at < new Date()) throw new AppError(400, 'code_expired', 'This code has expired');
    if (row.attempts >= MAX_CODE_ATTEMPTS) {
      throw new AppError(400, 'too_many_attempts', 'Too many wrong attempts. Request a new code.');
    }
    if (row.code_hash !== sha256(`${userId}:${code}`)) {
      // The caller commits this increment before reporting the failure.
      await trx.updateTable('one_time_codes').set({ attempts: row.attempts + 1 }).where('id', '=', row.id).execute();
      throw new WrongCodeError();
    }
    await trx.updateTable('one_time_codes').set({ consumed_at: new Date() }).where('id', '=', row.id).execute();
  }

  async issueLinkToken(
    trx: Kysely<DB>,
    user: UserRow,
    purpose: 'invite' | 'reset_password',
    companyName: string,
  ): Promise<() => Promise<void>> {
    const token = newToken();
    await this.issue(trx, user, purpose, token, sha256(token));
    const page = purpose === 'invite' ? 'accept-invite' : 'reset-password';
    const link = `${this.config.WEB_ORIGINS[0]}/${user.locale}/${page}?token=${token}`;
    const text = purpose === 'invite' ? MESSAGES.invite[user.locale](companyName, link) : MESSAGES.reset[user.locale](link);
    const subject = purpose === 'invite' ? MESSAGES.inviteSubject[user.locale] : MESSAGES.resetSubject[user.locale];
    return () =>
      user.email
        ? this.notifier.send({ channel: 'email', to: user.email, subject, text })
        : this.notifier.send({ channel: 'sms', to: user.mobile!, text });
  }

  /** Marks a link token used and returns the user it belongs to. */
  async redeemLinkToken(trx: Kysely<DB>, token: string, purpose: 'invite' | 'reset_password'): Promise<UserRow> {
    const row = await trx
      .selectFrom('one_time_codes')
      .selectAll()
      .where('code_hash', '=', sha256(token))
      .where('purpose', '=', purpose)
      .where('consumed_at', 'is', null)
      .where('expires_at', '>', new Date())
      .forUpdate()
      .executeTakeFirst();
    if (!row) throw new AppError(400, 'invalid_token', 'This link is invalid or has expired');
    await trx.updateTable('one_time_codes').set({ consumed_at: new Date() }).where('id', '=', row.id).execute();
    return trx.selectFrom('users').selectAll().where('id', '=', row.user_id).executeTakeFirstOrThrow();
  }
}

/** Signals a wrong code while letting the attempt counter commit. */
export class WrongCodeError extends Error {}
