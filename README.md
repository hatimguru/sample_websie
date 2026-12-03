# Masar — logistics management platform

Working name. A multi-tenant SaaS for delivery companies and merchants with their own
fleet: orders, pickup, hub sorting, dispatch, proof of delivery, cash on delivery,
returns, fleet, warehouse and reporting. Arabic and English, Saudi Arabia first.

The full product specification is in [docs/SPEC.md](docs/SPEC.md).

## What is built so far

Foundation (spec functions ACC-01, 03, 05, 07, 09):

- Company sign-up with a 14-day trial, in either operating mode
- Login by email or mobile number; sessions as httpOnly cookies (web) or bearer tokens (mobile apps)
- Mobile verification by one-time code, password reset, invitations
- Team management with roles and permissions
- Company profile
- Append-only activity log
- Tenant isolation enforced by PostgreSQL row-level security
- Operations console in Arabic (right-to-left) and English

SMS and email are not connected to a provider yet: messages are written to the API log
(`LogNotifier`). In development, read verification codes and invitation links there.

## Layout

```
apps/api         NestJS API (Kysely + PostgreSQL)
apps/web         Next.js operations console
packages/shared  Types, validation schemas, roles and permissions used by both
docs/SPEC.md     Product specification
```

## Running locally

Needs Node 22+, pnpm 10 and PostgreSQL 16.

```bash
pnpm install
cp .env.example .env

# Database: either containers…
docker compose up -d
# …or a locally installed PostgreSQL:
pnpm db:setup

pnpm db:migrate
pnpm dev:api     # http://localhost:4000
pnpm dev:web     # http://localhost:3000  (in a second terminal)
```

## Tests

```bash
bash scripts/dev-db.sh masar_test   # once: creates an empty test database
pnpm test
```

The API tests run against a real PostgreSQL database and include checks that one
company cannot read or write another's data, at both the API and the database level.

## How tenant isolation works

Every tenant-owned table has a `tenant_id` and a row-level security policy. The API
serves requests as the database role `masar_app`, which does not own the tables and so
cannot bypass the policies. Each unit of work runs through `TenantDb.run(tenantId, …)`,
which opens a transaction and sets `app.tenant_id`; with no tenant set, queries return
nothing. A second connection (`SystemDb`, owner role) is reserved for work that happens
before a tenant is known: sign-up, login and token redemption.

When adding a table: give it `tenant_id`, enable row-level security with the
`tenant_isolation` policy, and grant `masar_app` only the privileges it needs — see
`apps/api/migrations/0001_foundation.sql`.
