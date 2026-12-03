import { Injectable } from '@nestjs/common';
import type { Kysely } from 'kysely';
import type { DB } from '../db/types';

export interface RequestMeta {
  ip: string | null;
  userAgent: string | null;
}

export interface AuditEvent {
  tenantId: string;
  actorUserId: string | null;
  action: string;
  entityType?: string;
  entityId?: string;
  before?: unknown;
  after?: unknown;
  meta?: RequestMeta;
}

@Injectable()
export class AuditService {
  /** Writes inside the caller's transaction so the record commits or rolls back with the change. */
  async record(trx: Kysely<DB>, event: AuditEvent): Promise<void> {
    await trx
      .insertInto('audit_log')
      .values({
        tenant_id: event.tenantId,
        actor_user_id: event.actorUserId,
        action: event.action,
        entity_type: event.entityType ?? null,
        entity_id: event.entityId ?? null,
        before: event.before === undefined ? null : JSON.stringify(event.before),
        after: event.after === undefined ? null : JSON.stringify(event.after),
        ip: event.meta?.ip ?? null,
        user_agent: event.meta?.userAgent?.slice(0, 300) ?? null,
      })
      .execute();
  }
}
