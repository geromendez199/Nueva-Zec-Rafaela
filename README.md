# Nueva ZEC Rafaela 🅿️

App de estacionamiento medido para la ciudad de **Rafaela** (Santa Fe). Reemplazo moderno
del sistema actual (`zec.rafaela.gob.ar`): el vecino se registra e inicia sesión **con su DNI**,
carga saldo y, al estacionar, ingresa el **número de box pintado en el cordón**. Se cobra
**por minuto** y puede cortar manualmente o programar fin automático.

**Roles:** ciudadano (DNI + contraseña), persona verificadora (código que genera el admin,
controla autos y registra infracciones) y un administrador único (acceso por la web en `/admin`).

- **App:** Expo (React Native) SDK 58 — Android + iOS, con Expo Router.
- **Backend:** Supabase (Postgres + Auth + RLS + Realtime + Edge Functions + pg_cron).
- **Pagos:** Mercado Pago (Checkout Pro: débito, crédito y dinero en cuenta).

> Identidad propia (amarillo y carbón de la paleta de Rafaela, tipografía Montserrat). **No** usa el
> escudo oficial sin autorización: ver "Marca".

---

## 1. Requisitos

- Node 20+, `npm`
- Cuenta de [Expo](https://expo.dev) (para compilar con EAS) y de [Supabase](https://supabase.com)
- App de [Mercado Pago](https://www.mercadopago.com.ar/developers) (credenciales de producción)

## 2. Configuración local

```bash
npm install
cp .env.example .env      # completá con tu proyecto Supabase
npx expo start
```

Variables del cliente (archivo `.env`, son claves **públicas**):

```
EXPO_PUBLIC_SUPABASE_URL=https://TU-PROYECTO.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx
```

> Las pantallas con Apple Sign-In / Mercado Pago / Realtime necesitan un **development build**
> (`npx expo run:ios|android` o `eas build --profile development`), no Expo Go.

## 3. Base de datos

El esquema está en `supabase/migrations/`. Para aplicarlo a un proyecto nuevo:

```bash
supabase link --project-ref TU_REF
supabase db push
supabase db execute --file supabase/seed.sql   # boxes de prueba (solo dev)
```

Incluye: perfiles, vehículos, billetera (saldo en centavos), movimientos, boxes,
y sesiones de estacionamiento. Toda la lógica de dinero vive en funciones
`SECURITY DEFINER` (`start_parking`, `stop_parking`, `set_auto_end`, `credit_wallet`,
`close_due_sessions`) con **RLS** en todas las tablas. El cobro es **fraccionado por minuto**.
`pg_cron` corre `close_due_sessions()` cada minuto (fin automático, tope de tiempo y corte por saldo).

### Configurar la tarifa real

La tarifa está en la tabla `app_config`. Valor actual (tarifa oficial de Rafaela,
**$581,68/hora**, cobrada fraccionada por minuto = ~$9,69/min; 30 min = $290,84, 60 min = $581,68):

```sql
update public.app_config set
  price_per_hour_cents = 58168,         -- $581,68/h
  min_balance_to_start_cents = 10000,   -- $100
  auto_end_minutes = 60;
```

## 4. Edge Functions (Mercado Pago)

Desplegadas: `create-topup` (crea preferencia), `mp-webhook` (acredita saldo, firma validada),
`topup-return` (redirige al deep link). Secretos a cargar en Supabase:

```bash
supabase secrets set MP_ACCESS_TOKEN=APP_USR-xxx MP_WEBHOOK_SECRET=xxx
# SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY ya las provee la plataforma
```

En el panel de Mercado Pago, configurar la URL de webhook:
`https://TU-PROYECTO.supabase.co/functions/v1/mp-webhook` (evento *payments*).

## 5. Build y publicación en tiendas

```bash
npm i -g eas-cli && eas login
eas build --platform all --profile production
eas submit --platform all --profile production
```

- **iOS:** requiere Apple Developer Program (USD 99/año) y capability *Sign in with Apple*.
- **Android:** requiere Google Play Console (USD 25 pago único).

## 6. Roles

- `user` (por defecto), `inspector`, `admin`. Para habilitar un inspector:

```sql
update public.profiles set role = 'inspector' where id = '<uuid del usuario>';
```

El inspector ve en la app "Modo inspector" para verificar una patente (`check_plate`).

## 7. Documentos

Diagnóstico y plan: [`AUDIT.md`](AUDIT.md) · [`EXECUTION_PLAN.md`](EXECUTION_PLAN.md) · [`CHANGELOG.md`](CHANGELOG.md)

Técnicos (`docs/`):
- [`ARCHITECTURE.md`](docs/ARCHITECTURE.md) — arquitectura y decisiones.
- [`DATABASE.md`](docs/DATABASE.md) — modelo de datos y funciones.
- [`API.md`](docs/API.md) — contratos e integraciones.
- [`SECURITY.md`](docs/SECURITY.md) — controles y riesgos pendientes.
- [`DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — sistema de diseño.
- [`DEPLOYMENT.md`](docs/DEPLOYMENT.md) — despliegue y rollback.
- [`BACKUP_AND_RECOVERY.md`](docs/BACKUP_AND_RECOVERY.md) — respaldo y recuperación.
- [`PRODUCTION_READINESS.md`](docs/PRODUCTION_READINESS.md) — evaluación por dimensión.
- [`HANDOVER.md`](docs/HANDOVER.md) — transferencia técnica.

Institucionales y de negocio:
- [`USER_MANUAL.md`](docs/USER_MANUAL.md) — manual del ciudadano.
- [`ADMIN_MANUAL.md`](docs/ADMIN_MANUAL.md) — manual administrativo.
- [`ESCALABILIDAD.md`](docs/ESCALABILIDAD.md) — cómo aguanta ~100.000 usuarios.
- [`COSTOS-MUNICIPIO.md`](docs/COSTOS-MUNICIPIO.md) — costos y propuesta de cobro al municipio.

## Marca

Colores y tipografía inspirados en la identidad pública de Rafaela (violeta `#8E2E86`,
amarillo `#F7B500`, Montserrat). El **escudo/logo oficial** de la Municipalidad **no** se
incluye: para usarlo en producción hace falta autorización formal del municipio.

---
Hecho para vecinos de Rafaela 💜

## Tests y verificación

```bash
npm test              # unitarios (Vitest): tarifa por minuto, patentes, formato es-AR
npm run typecheck     # tsc --noEmit
npm run lint          # ESLint (config Expo)
npm run test:sql      # reglas de negocio y RLS sobre PostgreSQL descartable (requiere psql + PGHOST/PGPORT/PGUSER)
npm run test:smoke    # Edge Function register-citizen con Deno real + PostgreSQL (requiere deno, node + pg, y la base zec_smoke)
npx expo export --platform web   # build de producción web
```

Los tests E2E de navegador de la pasada anterior todavía no están versionados (ver `AUDIT.md`).
