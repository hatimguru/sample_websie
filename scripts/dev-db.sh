#!/usr/bin/env bash
# Creates the development roles and database on a locally installed PostgreSQL
# (use docker-compose instead if you prefer containers). Safe to run repeatedly.
set -euo pipefail
cd "$(dirname "$0")"
DB_NAME="${1:-masar}"
run() { if [ "$(id -u)" = "0" ]; then su postgres -c "psql -v ON_ERROR_STOP=1 $*"; else psql -U postgres -v ON_ERROR_STOP=1 "$@"; fi; }
run -q -f "$(pwd)/init-roles.sql" >/dev/null
if [ "$DB_NAME" != "masar" ]; then
  run -q -c "\"drop database if exists $DB_NAME\"" >/dev/null
  run -q -c "\"create database $DB_NAME owner masar\"" >/dev/null
fi
echo "database '$DB_NAME' ready"
