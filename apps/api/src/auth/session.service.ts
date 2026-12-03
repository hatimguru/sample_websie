import { Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { RequestMeta } from '../audit/audit.service';
import { SystemDb } from '../db/database';
import type { DB } from '../db/types';
import type { AuthContext } from './auth.types';
import { newToken, sha256 } from './crypto';

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

@Injectable()
export class SessionService {
  constructor(private readonly system: SystemDb) {}

  /** Creates a session and returns the token. Only its hash is stored. */
  async create(trx: Kysely<DB>, user: { id: string; tenant_id: string }, meta: RequestMeta): Promise<string> {
    const token = newToken();
    await trx
      .insertInto('sessions')
      .values({
        tenant_id: user.tenant_id,
        user_id: user.id,
        token_hash: sha256(token),
        user_agent: meta.userAgent?.slice(0, 300) ?? null,
        ip: meta.ip,
        expires_at: new Date(Date.now() + SESSION_TTL_MS),
      })
      .execute();
    return token;
  }

  /** Resolves a token to its user and tenant, or null when it is unknown, expired or revoked. */
  async resolve(token: string): Promise<(AuthContext & { blocked: 'user' | 'tenant' | null }) | null> {
    const db = this.system.db;
    const session = await db
      .selectFrom('sessions')
      .selectAll()
      .where('token_hash', '=', sha256(token))
      .where('revoked_at', 'is', null)
      .where('expires_at', '>', new Date())
      .executeTakeFirst();
    if (!session) return null;

    const [user, tenant] = await Promise.all([
      db.selectFrom('users').selectAll().where('id', '=', session.user_id).executeTakeFirstOrThrow(),
      db.selectFrom('tenants').selectAll().where('id', '=', session.tenant_id).executeTakeFirstOrThrow(),
    ]);

    if (Date.now() - session.last_seen_at.getTime() > TOUCH_INTERVAL_MS) {
      await db.updateTable('sessions').set({ last_seen_at: new Date() }).where('id', '=', session.id).execute();
    }
    const blocked =
      user.status !== 'active' ? 'user' : tenant.status === 'suspended' || tenant.status === 'closed' ? 'tenant' : null;
    return { user, tenant, sessionId: session.id, blocked };
  }

  async revoke(trx: Kysely<DB>, sessionId: string): Promise<void> {
    await trx.updateTable('sessions').set({ revoked_at: new Date() }).where('id', '=', sessionId).execute();
  }

  async revokeAllForUser(trx: Kysely<DB>, userId: string): Promise<void> {
    await trx
      .updateTable('sessions')
      .set({ revoked_at: new Date() })
      .where('user_id', '=', userId)
      .where('revoked_at', 'is', null)
      .execute();
  }
}
