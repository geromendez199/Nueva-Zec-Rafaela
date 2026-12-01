# Arquitectura

Nueva ZEC Rafaela es una app móvil (Expo/React Native) con backend administrado en Supabase.
Diseño deliberadamente simple: sin microservicios ni infraestructura compleja, para que un
equipo municipal pueda mantenerla.

## Componentes

```mermaid
flowchart TD
  subgraph Cliente
    APP["App Expo (iOS/Android)\nExpo Router + React Query"]
    WEB["Web (/admin + preview)\nmismo bundle, Expo export"]
  end
  subgraph Supabase
    AUTH["Auth (GoTrue)\nemail sintético por rol"]
    DB[("Postgres + RLS\nfunciones SECURITY DEFINER")]
    RT["Realtime\nwallets / parking_sessions"]
    CRON["pg_cron (1/min)\nclose_due_sessions()"]
    EF["Edge Functions\ncreate-topup / mp-webhook / topup-return"]
  end
  MP["Mercado Pago\nCheckout Pro"]
  APP -->|RPC + REST| DB
  APP -->|signInWithPassword| AUTH
  APP -->|suscripción| RT
  WEB -->|RPC admin| DB
  APP -->|invoke| EF
  EF -->|preferencia / verificación| MP
  MP -->|webhook firmado| EF
  EF -->|credit_wallet service_role| DB
  CRON --> DB
```

## Decisiones clave
- **Lógica de negocio en el servidor.** Cobro, inicio/fin de estacionamiento, acreditación de
  saldo y permisos viven en funciones `SECURITY DEFINER` con chequeo de rol. El frontend nunca
  es la única barrera.
- **Auth por rol con email sintético.** GoTrue es email-based; mapeamos:
  - ciudadano → `dni<DNI>@ciudadano.zec`, password = su contraseña.
  - verificadora → `<codigo>@verificador.zec`, password = el código.
  - admin → email real, acceso sólo web.
  Evita confirmación por correo (no hay inbox real) y da control total; documentado como decisión.
- **Realtime en vez de polling.** Cada dispositivo escucha sólo sus filas (`user_id`). El
  cronómetro corre en el cliente.
- **Cierre automático con cron.** `close_due_sessions()` cobra y cierra por fin automático, tope
  de tiempo o saldo agotado; recorre sólo sesiones activas.
- **Un solo bundle.** La misma app Expo exporta a web; el panel admin vive en `/admin`.

## Flujo de datos (estacionar)
1. App llama `start_parking(vehicle, box, auto_end)` → valida saldo, vehículo, box libre, crea sesión.
2. Cronómetro local; Realtime refleja cambios.
3. `stop_parking(session)` (o el cron) → `_close_session` cobra `ceil(minutos) × tarifa/60`, descuenta saldo, registra movimiento.

## Capas del código (cliente)
- `src/app/**` — rutas (Expo Router). `index.tsx` redirige por rol.
- `src/lib/` — `supabase.ts` (cliente), `auth.tsx` (sesión/roles), `queries.ts` (datos con React Query), `types.ts`, `format.ts`, `theme.ts`.
- `src/components/` — UI reutilizable (`ui.tsx`), tarjeta de sesión, cordón pintado.
- `supabase/` — migraciones, seed, Edge Functions, `config.toml`.
