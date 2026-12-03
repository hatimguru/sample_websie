import { Controller, Get, Query } from '@nestjs/common';
import type { z } from 'zod';
import { AuditEntryDto, auditQuerySchema } from '@masar/shared';
import { AuthContext, CurrentAuth, RequirePermission } from '../auth/auth.types';
import { ZodPipe } from '../common/zod.pipe';
import { TenantDb } from '../db/database';

/** ACC-09: who did what and when. Newest first; page backwards with `before`. */
@Controller('v1/audit-log')
export class AuditController {
  constructor(private readonly tenantDb: TenantDb) {}

  @Get()
  @RequirePermission('audit.view')
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodPipe(auditQuerySchema)) query: z.output<typeof auditQuerySchema>,
  ): Promise<{ items: AuditEntryDto[]; nextBefore: number | null }> {
    return this.tenantDb.run(auth.tenant.id, async (trx) => {
      let q = trx
        .selectFrom('audit_log as a')
        .leftJoin('users as u', 'u.id', 'a.actor_user_id')
        .select(['a.id', 'a.action', 'a.entity_type', 'a.entity_id', 'a.before', 'a.after', 'a.ip', 'a.created_at', 'u.id as actor_id', 'u.name as actor_name'])
        .orderBy('a.id', 'desc')
        .limit(query.limit + 1);
      if (query.action) q = q.where('a.action', '=', query.action);
      if (query.actorUserId) q = q.where('a.actor_user_id', '=', query.actorUserId);
      if (query.before) q = q.where('a.id', '<', query.before);
      const rows = await q.execute();
      const page = rows.slice(0, query.limit);
      return {
        items: page.map((r) => ({
          id: r.id,
          action: r.action,
          entityType: r.entity_type,
          entityId: r.entity_id,
          actor: r.actor_id ? { id: r.actor_id, name: r.actor_name! } : null,
          before: r.before,
          after: r.after,
          ip: r.ip,
          createdAt: r.created_at.toISOString(),
        })),
        nextBefore: rows.length > query.limit ? page[page.length - 1]!.id : null,
      };
    });
  }
}
