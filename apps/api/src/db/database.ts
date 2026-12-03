import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Kysely, PostgresDialect, sql } from 'kysely';
import { Pool, types } from 'pg';
import { CONFIG, Config } from '../config';
import type { DB } from './types';

// bigint identity columns (audit_log.id) fit comfortably in a JS number.
types.setTypeParser(20, (v) => Number(v));

function connect(connectionString: string, max: number): Kysely<DB> {
  return new Kysely<DB>({ dialect: new PostgresDialect({ pool: new Pool({ connectionString, max }) }) });
}

/**
 * Owner connection, not subject to row-level security. Reserved for work that happens
 * before a tenant is known (sign-up, login, session lookup, token redemption).
 * Business modules must use TenantDb instead.
 */
@Injectable()
export class SystemDb implements OnModuleDestroy {
  readonly db: Kysely<DB>;
  constructor(@Inject(CONFIG) config: Config) {
    this.db = connect(config.DATABASE_ADMIN_URL, 5);
  }
  onModuleDestroy() {
    return this.db.destroy();
  }
}

/**
 * Tenant-scoped access. Every unit of work runs in a transaction that first sets
 * app.tenant_id, which the row-level security policies read. Queries cannot see or
 * write another tenant's rows even if a WHERE clause is forgotten.
 */
@Injectable()
export class TenantDb implements OnModuleDestroy {
  private readonly db: Kysely<DB>;
  constructor(@Inject(CONFIG) config: Config) {
    this.db = connect(config.DATABASE_URL, 10);
  }

  run<T>(tenantId: string, work: (trx: Kysely<DB>) => Promise<T>): Promise<T> {
    return this.db.transaction().execute(async (trx) => {
      await sql`select set_config('app.tenant_id', ${tenantId}, true)`.execute(trx);
      return work(trx);
    });
  }

  onModuleDestroy() {
    return this.db.destroy();
  }
}

/** PostgreSQL unique-violation helper: returns the constraint name, or null. */
export function uniqueViolation(error: unknown): string | null {
  const e = error as { code?: string; constraint?: string };
  return e?.code === '23505' ? (e.constraint ?? 'unknown') : null;
}
