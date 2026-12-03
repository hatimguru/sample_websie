# Run Masar on this computer, from the beginning

Instructions for a Claude Code session running **on the user's own computer**.
Goal: get the project running locally from a clean start, open it in the user's
default browser, and leave both servers running.

Rules:

- Do not change the application code. If a step fails, show the error and fix
  only the local setup (tools, database, environment file).
- Ask before installing anything on the computer.
- Do not commit or push anything.

## The project

- Repository: `hatimguru/sample_websie` (https://github.com/hatimguru/sample_websie.git)
- Branch: `claude/logistics-saas-planning-feswcd` (the work is **not** on the default branch)
- pnpm monorepo:
  - `apps/api` — NestJS API, port 4000
  - `apps/web` — Next.js console, port 3000
  - `packages/shared` — code shared by both
- `README.md` in the repository has the project's own run notes.

## Step 1 — Get the code

If the current folder is not a clone of the repository, clone it and enter it:

```bash
git clone https://github.com/hatimguru/sample_websie.git
```

Then, inside the clone:

```bash
git fetch origin claude/logistics-saas-planning-feswcd
```

```bash
git checkout claude/logistics-saas-planning-feswcd
```

## Step 2 — Check prerequisites

| Needed | Check | Notes |
|---|---|---|
| Node 22 or newer | `node -v` | |
| pnpm 10 | `pnpm -v` | If missing: `corepack enable` then `corepack prepare pnpm@10.28.0 --activate`, or `npm i -g pnpm@10` |
| A database: Docker **or** PostgreSQL 16 | `docker info` / `psql --version` | Docker must be running, not only installed |

If something is missing, stop and tell the user exactly what to install (or
install it once they approve). Check also that ports 3000, 4000 and 5432 are free.

## Step 3 — Install dependencies

```bash
pnpm install
```

## Step 4 — Environment file

Copy `.env.example` to `.env` at the repository root and keep the defaults.
Do not overwrite an existing `.env`.

- macOS / Linux / Git Bash: `cp .env.example .env`
- Windows PowerShell: `Copy-Item .env.example .env`

## Step 5 — Database

**With Docker (preferred):**

```bash
docker compose up -d
```

This starts PostgreSQL 16 (PostGIS image) on port 5432 and creates the roles
and the database on first start. Wait a few seconds until it accepts connections.

**Without Docker, with a local PostgreSQL 16:**

- macOS / Linux: `pnpm db:setup`
- Windows: the script is bash, so run the SQL directly as the postgres superuser:
  `psql -U postgres -v ON_ERROR_STOP=1 -f scripts/init-roles.sql`

Either way the result is: roles `masar` (password `masar`) and `masar_app`
(password `masar_app`), and a database `masar` owned by `masar`. These are
development passwords that match `.env.example`.

## Step 6 — Build the shared package, then migrate

Build the shared package first. On a fresh clone the migration otherwise fails
with `Cannot find module '@masar/shared'`.

```bash
pnpm build:shared
```

```bash
pnpm db:migrate
```

Expected output ends with `applied 0001_foundation.sql` (or nothing new if it
was already applied).

## Step 7 — Start the API

Run in the background and keep its output in a log you can read later:

```bash
pnpm dev:api
```

Wait until http://localhost:4000/health returns `{"status":"ok"}`.

**Windows note (expected, not yet tested on Windows).** The API's `dev` script
uses the shell form `(tsc --watch & node --watch ...)`. In `cmd.exe`, which pnpm
uses on Windows, `&` runs the commands one after the other, so the compiler
watch never ends and the server never starts. If the health check does not come
up and the log shows only `Watching for file changes`, do one of these (no
application code changes):

- run `pnpm dev:api` from Git Bash or WSL; or
- tell pnpm to use bash for scripts, for example
  `pnpm config set script-shell "C:\\Program Files\\Git\\bin\\bash.exe"`; or
- start the server by hand from `apps/api` after `pnpm build:shared`:
  `pnpm exec tsc -p tsconfig.json` then
  `node --watch --env-file-if-exists=../../.env dist/src/main.js`

## Step 8 — Start the web app

Also in the background:

```bash
pnpm dev:web
```

Wait until http://localhost:3000 responds (the first page takes a few seconds
to compile).

## Step 9 — Open the browser

Open http://localhost:3000 in the user's default browser:

- Windows: `start http://localhost:3000`
- macOS: `open http://localhost:3000`
- Linux: `xdg-open http://localhost:3000`

It redirects to the Arabic login page at `/ar/login`. There is an "English"
language switch at the top of the page.

## Step 10 — Tell the user, briefly

- That it is running, and the address: http://localhost:3000
- That they can create an account from the "create a company account" link
  (Arabic: "أنشئ حساب شركة") under the login button.
- That no SMS or email provider is connected. The 6-digit mobile verification
  code, and any invitation or password-reset links, are printed in the API's
  output on lines starting with `[Notifier]`. Show them where that output is.
- When the user signs up, read the code from the API output and give it to them.

Leave both servers running.

## Checks that it worked

| Check | Expected |
|---|---|
| `GET http://localhost:4000/health` | `{"status":"ok"}` |
| `GET http://localhost:3000/` | redirect, ending at `/ar/login` |
| `GET http://localhost:3000/ar/login` | 200, login form with the "مسار" logo |

## Starting over completely

To wipe the local state and repeat from Step 3:

- Stop both servers.
- Docker database: `docker compose down -v` (deletes the database volume).
- Local PostgreSQL: as the postgres superuser, `drop database masar;` then
  repeat Step 5.
- Delete `node_modules` folders and `.env` if a fully clean start is wanted.

Ask the user before deleting the database if it may hold data they created.
