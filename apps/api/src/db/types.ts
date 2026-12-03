import type { ColumnType, Generated, Selectable } from 'kysely';
import type { Locale, Role, TenantMode } from '@masar/shared';

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;
type NullableTimestamp = ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
/** jsonb written as a JSON string, read back parsed. */
type Json = ColumnType<unknown, string | null | undefined, never>;

export interface TenantsTable {
  id: Generated<string>;
  name: string;
  legal_name: string | null;
  cr_number: string | null;
  vat_number: string | null;
  address: string | null;
  country: string;
  currency: string;
  timezone: string;
  default_locale: Locale;
  mode: TenantMode;
  status: Generated<'trial' | 'active' | 'past_due' | 'suspended' | 'closed'>;
  trial_ends_at: NullableTimestamp;
  brand_color: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface UsersTable {
  id: Generated<string>;
  tenant_id: string;
  name: string;
  email: string | null;
  mobile: string | null;
  password_hash: string | null;
  role: Role;
  status: Generated<'invited' | 'active' | 'disabled'>;
  locale: Locale;
  mobile_verified_at: NullableTimestamp;
  last_login_at: NullableTimestamp;
  invited_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SessionsTable {
  id: Generated<string>;
  tenant_id: string;
  user_id: string;
  token_hash: string;
  user_agent: string | null;
  ip: string | null;
  created_at: Generated<Date>;
  last_seen_at: Generated<Date>;
  expires_at: Timestamp;
  revoked_at: NullableTimestamp;
}

export type CodePurpose = 'verify_mobile' | 'invite' | 'reset_password';

export interface OneTimeCodesTable {
  id: Generated<string>;
  tenant_id: string;
  user_id: string;
  purpose: CodePurpose;
  code_hash: string;
  attempts: Generated<number>;
  expires_at: Timestamp;
  consumed_at: NullableTimestamp;
  created_at: Generated<Date>;
}

export interface AuditLogTable {
  id: Generated<number>;
  tenant_id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  before: Json;
  after: Json;
  ip: string | null;
  user_agent: string | null;
  created_at: Generated<Date>;
}

export interface DB {
  tenants: TenantsTable;
  users: UsersTable;
  sessions: SessionsTable;
  one_time_codes: OneTimeCodesTable;
  audit_log: AuditLogTable;
}

export type TenantRow = Selectable<TenantsTable>;
export type UserRow = Selectable<UsersTable>;
