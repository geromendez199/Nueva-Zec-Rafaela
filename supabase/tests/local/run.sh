#!/usr/bin/env bash
# Ejecuta la suite SQL contra una base PostgreSQL descartable.
# Uso: PGHOST=/tmp PGPORT=54329 PGUSER=postgres supabase/tests/local/run.sh
# Nunca apunta a un proyecto de Supabase: crea y borra su propia base.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
export PGHOST="${PGHOST:-localhost}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}"
DB="zec_test_$(date +%s)"
P="psql -v ON_ERROR_STOP=1 -q"
trap '$P -d postgres -c "drop database if exists $DB;" >/dev/null 2>&1 || true' EXIT

$P -d postgres -c "create database $DB;"
$P -d "$DB" -f "$ROOT/supabase/tests/local/stubs.sql" >/dev/null 2>&1

HAS_CRON=$($P -d "$DB" -tA -c "select count(*) from pg_available_extensions where name='pg_cron';")
TMP="$(mktemp -d)"
for f in "$ROOT"/supabase/migrations/*.sql; do
  out="$TMP/$(basename "$f")"
  if [ "$HAS_CRON" = "0" ]; then
    grep -v -E "^create extension if not exists pg_cron|^select cron\.schedule" "$f" > "$out"
    echo "aviso: pg_cron no disponible; se omiten sus líneas en $(basename "$f")"
  else
    cp "$f" "$out"
  fi
  echo "migración: $(basename "$f")"
  $P -d "$DB" -f "$out"
done
$P -d "$DB" -f "$ROOT/supabase/tests/001_reglas_de_negocio.sql"
rm -rf "$TMP"
echo "SUITE COMPLETA"
