# API y contratos

La app no expone una API REST propia: usa la **API autogenerada de Supabase** (PostgREST) y
llamadas **RPC** a funciones Postgres. Toda operación sensible pasa por RPC con autorización en
el servidor. Autenticación por JWT de Supabase (header `Authorization: Bearer <token>`).

## RPC (funciones de negocio)
| Endpoint (`/rest/v1/rpc/...`) | Rol | Parámetros | Devuelve |
|---|---|---|---|
| `start_parking` | ciudadano | `p_vehicle_id`, `p_box_code`, `p_auto_end` | sesión |
| `stop_parking` | ciudadano | `p_session_id` | sesión |
| `set_auto_end` | ciudadano | `p_session_id`, `p_enabled` | sesión |
| `register_citizen` | anon | `p_dni`,`p_password`,`p_full_name`,`p_phone`,`p_plate` | void |
| `check_plate` | verificadora/admin | `p_plate` | estado de la patente |
| `report_infraction` | verificadora/admin | `p_plate`,`p_box_code`,`p_observations`,`p_lat`,`p_lng` | infracción |
| `admin_create_verifier` | admin | `p_full_name` | código |
| `admin_regen_code` | admin | `p_user_id` | código |
| `admin_list_verifiers` / `admin_list_infractions` / `admin_list_users` | admin | — / `p_status` / — | filas |

Errores: las funciones lanzan excepciones con mensaje en español (p. ej. "Saldo insuficiente",
"La patente ya tiene un estacionamiento activo"); el cliente los muestra al usuario.

## Lectura (PostgREST con RLS)
`profiles`, `wallets`, `wallet_transactions`, `parking_sessions`, `vehicles`, `app_config`,
`parking_boxes`, `infractions`, `audit_log`. Cada tabla filtra por RLS según el usuario y su rol.

## Realtime
Suscripción a cambios de `wallets` y `parking_sessions` filtrados por `user_id` (saldo y sesión al instante).

## Edge Functions (Mercado Pago)
| Función | JWT | Descripción |
|---|---|---|
| `create-topup` | sí | Crea la preferencia de Checkout Pro para cargar saldo |
| `mp-webhook` | no (firma HMAC) | Recibe el pago aprobado y acredita saldo (idempotente) |
| `topup-return` | no | Redirige al deep link de la app tras el pago |

## Integración externa
Mercado Pago (API de preferencias y de pagos). La verificación del pago se hace server-side
consultando la API de MP; el webhook valida firma antes de acreditar.
