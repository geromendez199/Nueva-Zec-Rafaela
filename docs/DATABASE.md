# Modelo de datos

Postgres (Supabase). Dinero siempre en **centavos** (`bigint`). RLS activa en todas las tablas.

## Tablas

```mermaid
erDiagram
  profiles ||--o| wallets : tiene
  profiles ||--o{ vehicles : posee
  profiles ||--o{ parking_sessions : inicia
  profiles ||--o{ wallet_transactions : genera
  profiles ||--o{ infractions : registra
  parking_boxes ||--o{ parking_sessions : ocupa
  vehicles ||--o{ parking_sessions : usa
```

- **app_config** — tarifa y parámetros (`price_per_hour_cents`, mínimos, `auto_end_minutes`, topes). Fila única.
- **profiles** — `id` (= `auth.users.id`), `full_name`, `dni`, `phone`, `role` (`user`/`inspector`/`admin`), `onboarded`. Las verificadoras no guardan código: la contraseña (igual al código) está hasheada en `auth.users`.
- **vehicles** — `user_id`, `plate` (constraint de formato AR: ABC123 / AB123CD / motos), único por usuario.
- **parking_boxes** — `code` (1–4 dígitos), `zone`, `active`.
- **wallets** — `user_id`, `balance_cents` (≥ 0).
- **wallet_transactions** — `type` (`topup`/`parking`/`refund`/`adjustment`), `amount_cents` (± ), `balance_after_cents`, `mp_payment_id` único (idempotencia).
- **parking_sessions** — `plate`, `box_code`, `started_at`, `auto_end_at`, `ended_at`, `status`, `end_reason`, `price_per_hour_cents`, `charged_cents`. Índices únicos parciales: una sesión activa por patente y por box.
- **infractions** — `plate`, `box_code`, `inspector_id`, `observations`, `had_active_session`, `status` (`pendiente`/`enviada`/`anulada`), `lat`/`lng`.
- **audit_log** — `actor_id`, `action`, `entity`, `entity_id`, `detail` (jsonb), `created_at`. Inmutable desde la API; sólo lee el admin.
- **signup_log** — eliminada en la migración 050000 (sólo servía al throttle global retirado).

## Funciones (API de negocio)
| Función | Rol | Qué hace |
|---|---|---|
| `start_parking(vehicle, box, auto_end)` | authenticated | Inicia sesión; valida saldo/box/patente |
| `stop_parking(session)` | authenticated | Cierra y cobra (corte manual) |
| `set_auto_end(session, enabled)` | authenticated | Activa/desactiva fin automático |
| `check_plate(plate)` | inspector/admin | ¿La patente está pagando? |
| `report_infraction(plate, box, obs, lat, lng)` | inspector/admin | Registra auto sin pago |
| `register_citizen(dni, pass, nombre, tel, patente)` | anon | Alta de ciudadano (sin límite por origen: ver SECURITY.md) |
| `admin_create_verifier(nombre)` | admin | Crea verificadora y devuelve su código |
| `admin_regen_code(user_id)` | admin | Regenera el código de una verificadora |
| `admin_list_verifiers()` / `admin_list_infractions(status)` / `admin_list_users()` | admin | Listados |
| `credit_wallet(user, monto, mp_id)` | service_role | Acredita saldo (webhook MP), idempotente |
| `close_due_sessions()` | cron | Cierra sesiones vencidas |

Funciones internas: `_close_session`, `_cost_cents`, `_elapsed_minutes`, `_audit*`.

## Migraciones
En `supabase/migrations/` (orden cronológico). Reproducibles con `supabase db push`.
No se ejecutan resets ni se borran datos reales. Ver `docs/BACKUP_AND_RECOVERY.md`.
