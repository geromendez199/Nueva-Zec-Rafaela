#!/usr/bin/env bash
# Prueba de humo de la Edge Function register-citizen contra PostgreSQL real.
# Requiere: deno, node con el paquete pg (NODE_PATH), psql, y una base con migraciones
# aplicadas. Variables: DENO_BIN, PGHOST, PGPORT, PGUSER, SMOKE_DB.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DENO_BIN="${DENO_BIN:-deno}"
# Sin package.json de la raíz: Deno no debe pasar a modo node_modules administrado (falla sin node_modules).
export DENO_NO_PACKAGE_JSON=1
SMOKE_DB="${SMOKE_DB:-zec_smoke}"
export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-54329}" PGUSER="${PGUSER:-postgres}"
export SUPABASE_URL="http://localhost:54400" SUPABASE_SERVICE_ROLE_KEY="smoke-service-key" IP_HASH_SALT="smoke-salt"
PSQL="psql -v ON_ERROR_STOP=1 -tA -d $SMOKE_DB"
export SMOKE_DB

# Base fresca con stubs de Supabase y todas las migraciones (los conteos del smoke dependen de esto).
psql -v ON_ERROR_STOP=1 -q -d postgres -c "drop database if exists $SMOKE_DB;" -c "create database $SMOKE_DB;"
psql -v ON_ERROR_STOP=1 -q -d "$SMOKE_DB" -f "$ROOT/supabase/tests/local/stubs.sql" >/dev/null 2>&1
HAS_CRON=$(psql -tA -d "$SMOKE_DB" -c "select count(*) from pg_available_extensions where name='pg_cron';")
TMP="$(mktemp -d)"
for f in "$ROOT"/supabase/migrations/*.sql; do
  out="$TMP/$(basename "$f")"
  if [ "$HAS_CRON" = "0" ]; then grep -v -E "^create extension if not exists pg_cron|^select cron\.schedule" "$f" > "$out"; else cp "$f" "$out"; fi
  psql -v ON_ERROR_STOP=1 -q -d "$SMOKE_DB" -f "$out" >/dev/null
done
rm -rf "$TMP"

LOG_REST="${RUNNER_TEMP:-/tmp}/smoke-rest.log"
LOG_FN="${RUNNER_TEMP:-/tmp}/smoke-fn.log"
node "$ROOT/supabase/tests/smoke/fake-postgrest.cjs" >"$LOG_REST" 2>&1 & REST=$!
"$DENO_BIN" run --allow-net --allow-env --allow-read --no-prompt "$ROOT/supabase/functions/register-citizen/index.ts" >"$LOG_FN" 2>&1 & FN=$!
trap 'kill $REST $FN 2>/dev/null || true; psql -q -d postgres -c "drop database if exists $SMOKE_DB;" >/dev/null 2>&1 || true' EXIT

# Esperar a que ambos servicios respondan (el primer arranque de Deno descarga dependencias npm).
wait_port() { # url -> 0 si responde algo (cualquier código HTTP), 1 si no responde a tiempo
  local code
  for _ in $(seq 1 240); do
    code=$(curl -s --max-time 3 -o /dev/null -w "%{http_code}" "$1" || true)
    if [ "$code" != "000" ] && [ -n "$code" ]; then return 0; fi
    sleep 0.5
  done
  return 1
}
if ! wait_port http://localhost:54400/; then echo "fake-postgrest no respondió"; cat "$LOG_REST"; exit 1; fi
if ! wait_port http://localhost:8000/; then echo "register-citizen no respondió"; cat "$LOG_FN"; exit 1; fi

FAILS=0
post() { # ip body -> imprime "STATUS BODY"
  curl -s --max-time 10 -o "${RUNNER_TEMP:-/tmp}/smoke-body.json" -w "%{http_code}" -X POST http://localhost:8000 \
    -H "Content-Type: application/json" -H "X-Forwarded-For: $1" -d "$2"
}
body() { printf '{"dni":"%s","password":"clave123","fullName":"Vecino %s","phone":"3411234567","plate":"%s"}' "$1" "$1" "$2"; }
expect() { # nombre, esperado, obtenido
  if [ "$2" = "$3" ]; then echo "OK   $1 ($3)"; else echo "FAIL $1: esperado $2, obtuvo $3"; FAILS=$((FAILS+1)); fi
}

IP1=190.1.1.1; IP2=190.2.2.2
expect "alta válida" 201 "$(post $IP1 "$(body 30111222 AB123CD)")"
expect "DNI duplicado devuelve 422" 422 "$(post $IP1 "$(body 30111222 AB123CD)")"
expect "altas 3 a 5 permitidas" "201 201 201" "$(echo "$(post $IP1 "$(body 30111223 CD456EF)") $(post $IP1 "$(body 30111224 EF789GH)") $(post $IP1 "$(body 30111225 GH111AA)")")"
expect "6.º intento bloqueado con 429" 429 "$(post $IP1 "$(body 30111226 IJ222BB)")"
expect "otro origen tiene su propio cupo" 201 "$(post $IP2 "$(body 30111227 KL333CC)")"
expect "cuerpo inválido devuelve 400" 400 "$(post 190.3.3.3 '{"dni":123}')"
expect "intentos contados por origen (IP1)" 5 "$($PSQL -c "select count(*) from public.signup_attempts where ip_hash = (select ip_hash from public.signup_attempts group by ip_hash order by count(*) desc limit 1);")"
expect "cuentas creadas (5 válidas)" 5 "$($PSQL -c "select count(*) from auth.users where email like 'dni%@ciudadano.zec';")"
expect "hash de IP con formato SHA-256" 1 "$($PSQL -c "select bool_and(ip_hash ~ '^[0-9a-f]{64}\$')::int from public.signup_attempts;")"
expect "ninguna IP guardada en claro" 0 "$($PSQL -c "select count(*) from public.signup_attempts where ip_hash in ('$IP1','$IP2');")"

echo "----"
if [ "$FAILS" -eq 0 ]; then echo "SMOKE OK"; else echo "SMOKE FALLÓ: $FAILS"; echo "--- log de la función:"; cat "$LOG_FN"; echo "--- log del REST de prueba:"; cat "$LOG_REST"; exit 1; fi
