-- Foundation: tenants, users, sessions, one-time codes, audit log.
--
-- Tenant isolation: every tenant-owned table has tenant_id and a row-level security
-- policy comparing it to the per-transaction setting app.tenant_id. The application
-- serves requests as role masar_app, which does not own the tables and therefore
-- cannot bypass the policies. With no tenant set, masar_app sees no rows at all.

create extension if not exists citext;

create function current_tenant_id() returns uuid
  language sql stable
  as $$ select nullif(current_setting('app.tenant_id', true), '')::uuid $$;

create function set_updated_at() returns trigger
  language plpgsql
  as $$ begin new.updated_at = now(); return new; end $$;

create type tenant_mode as enum ('delivery_company', 'own_fleet');
create type tenant_status as enum ('trial', 'active', 'past_due', 'suspended', 'closed');
create type user_status as enum ('invited', 'active', 'disabled');
create type code_purpose as enum ('verify_mobile', 'invite', 'reset_password');

create table tenants (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  legal_name      text,
  cr_number       text,
  vat_number      text,
  address         text,
  country         char(2) not null default 'SA',
  currency        char(3) not null default 'SAR',
  timezone        text not null default 'Asia/Riyadh',
  default_locale  text not null default 'ar' check (default_locale in ('ar', 'en')),
  mode            tenant_mode not null,
  status          tenant_status not null default 'trial',
  trial_ends_at   timestamptz,
  brand_color     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger tenants_updated_at before update on tenants
  for each row execute function set_updated_at();

create table users (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references tenants (id),
  name                text not null,
  -- One person, one account: email and mobile are unique across the whole platform
  -- so that login needs no "which company?" step.
  email               citext unique,
  mobile              text unique,
  password_hash       text,
  role                text not null,
  status              user_status not null default 'invited',
  locale              text not null default 'ar' check (locale in ('ar', 'en')),
  mobile_verified_at  timestamptz,
  last_login_at       timestamptz,
  invited_by          uuid references users (id),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  check (email is not null or mobile is not null)
);
create index users_tenant_idx on users (tenant_id);
create trigger users_updated_at before update on users
  for each row execute function set_updated_at();

create table sessions (
  id            uuid primary key default gen_random_uuid(),
  tenant_id     uuid not null references tenants (id),
  user_id       uuid not null references users (id),
  -- SHA-256 of the session token; the token itself is never stored.
  token_hash    text not null unique,
  user_agent    text,
  ip            text,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  expires_at    timestamptz not null,
  revoked_at    timestamptz
);
create index sessions_user_idx on sessions (user_id);

create table one_time_codes (
  id           uuid primary key default gen_random_uuid(),
  tenant_id    uuid not null references tenants (id),
  user_id      uuid not null references users (id),
  purpose      code_purpose not null,
  code_hash    text not null,
  attempts     int not null default 0,
  expires_at   timestamptz not null,
  consumed_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index one_time_codes_user_idx on one_time_codes (user_id, purpose);
create index one_time_codes_hash_idx on one_time_codes (code_hash);

create table audit_log (
  id             bigint generated always as identity primary key,
  tenant_id      uuid not null references tenants (id),
  actor_user_id  uuid references users (id),
  action         text not null,
  entity_type    text,
  entity_id      text,
  before         jsonb,
  after          jsonb,
  ip             text,
  user_agent     text,
  created_at     timestamptz not null default now()
);
create index audit_log_tenant_idx on audit_log (tenant_id, id desc);

-- The audit log is append-only for every role, including the table owner.
create function forbid_change() returns trigger
  language plpgsql
  as $$ begin raise exception '% is append-only', tg_table_name; end $$;
create trigger audit_log_append_only before update or delete on audit_log
  for each row execute function forbid_change();
create trigger audit_log_no_truncate before truncate on audit_log
  for each statement execute function forbid_change();

-- Row-level security -------------------------------------------------------------

alter table tenants enable row level security;
create policy tenant_isolation on tenants
  using (id = current_tenant_id()) with check (id = current_tenant_id());

do $$
declare t text;
begin
  foreach t in array array['users', 'sessions', 'one_time_codes', 'audit_log'] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy tenant_isolation on %I using (tenant_id = current_tenant_id()) with check (tenant_id = current_tenant_id())', t);
  end loop;
end $$;

-- Privileges for the request-serving role. Nothing is granted by default.
grant usage on schema public to masar_app;
grant select, update on tenants to masar_app;
grant select, insert, update on users to masar_app;
grant select, update on sessions to masar_app;
grant select, insert, update on one_time_codes to masar_app;
grant select, insert on audit_log to masar_app;
