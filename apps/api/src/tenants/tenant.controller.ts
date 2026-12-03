import { Body, Controller, Get, Patch } from '@nestjs/common';
import type { z } from 'zod';
import { TenantDto, updateTenantSchema } from '@masar/shared';
import { AuditService, RequestMeta } from '../audit/audit.service';
import { AuthContext, CurrentAuth, Meta, RequirePermission } from '../auth/auth.types';
import { toTenantDto } from '../common/mappers';
import { ZodPipe } from '../common/zod.pipe';
import { TenantDb } from '../db/database';

/** ACC-05: company profile. */
@Controller('v1/tenant')
export class TenantController {
  constructor(
    private readonly tenantDb: TenantDb,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequirePermission('tenant.view')
  get(@CurrentAuth() auth: AuthContext): TenantDto {
    return toTenantDto(auth.tenant);
  }

  @Patch()
  @RequirePermission('tenant.edit')
  update(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodPipe(updateTenantSchema)) body: z.output<typeof updateTenantSchema>,
    @Meta() meta: RequestMeta,
  ): Promise<TenantDto> {
    return this.tenantDb.run(auth.tenant.id, async (trx) => {
      const before = toTenantDto(auth.tenant);
      const changes = {
        name: body.name,
        legal_name: body.legalName,
        cr_number: body.crNumber,
        vat_number: body.vatNumber,
        address: body.address,
        default_locale: body.defaultLocale,
        brand_color: body.brandColor,
      };
      if (Object.values(changes).every((v) => v === undefined)) return before;
      const row = await trx.updateTable('tenants').set(changes).where('id', '=', auth.tenant.id).returningAll().executeTakeFirstOrThrow();
      const after = toTenantDto(row);
      await this.audit.record(trx, {
        tenantId: auth.tenant.id,
        actorUserId: auth.user.id,
        action: 'tenant.updated',
        entityType: 'tenant',
        entityId: auth.tenant.id,
        before,
        after,
        meta,
      });
      return after;
    });
  }
}
