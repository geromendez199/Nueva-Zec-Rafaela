# Transferencia técnica (Handover)

Para un equipo de sistemas que recibe el proyecto sin contexto previo.

## Qué es
App de estacionamiento medido de Rafaela. Stack: **Expo/React Native** (cliente, Android/iOS +
web) y **Supabase** (Postgres + Auth + Realtime + Edge Functions). Sin servidores propios.

## Primeros pasos
1. `npm install`
2. `cp .env.example .env` y completar con el proyecto Supabase.
3. `npx expo start` (desarrollo). Login social/pagos requieren *development build* (`eas build --profile development`), no Expo Go.
4. Typecheck: `npx tsc --noEmit`. Export web: `npx expo export --platform web`.

## Dónde está cada cosa
- Rutas y pantallas: `src/app/**` (Expo Router). Entrada y ruteo por rol: `src/app/index.tsx`.
- Acceso a datos: `src/lib/queries.ts` (React Query) sobre `src/lib/supabase.ts`.
- Sesión y roles: `src/lib/auth.tsx`. Tipos: `src/lib/types.ts`. Diseño: `src/lib/theme.ts`.
- Backend: `supabase/migrations/**` (esquema), `supabase/functions/**` (Mercado Pago), `supabase/seed.sql`.

## Roles y accesos
- **Ciudadano**: DNI + contraseña (se registra solo).
- **Persona verificadora**: código que genera el admin (ingreso "Soy personal").
- **Admin**: email + contraseña, sólo por la web en `/admin`. Hay un único admin.

## Operaciones frecuentes (SQL, con cuidado)
- Cambiar tarifa: `update app_config set price_per_hour_cents = <centavos>;`
- Cargar padrón de boxes real (reemplaza los de prueba): insertar en `parking_boxes`.
- Ver auditoría: `select * from audit_log order by created_at desc;` (sólo admin por RLS; con service_role desde el panel de Supabase).
- Nunca `truncate`/`reset` sobre tablas con datos reales. Cambios de esquema → nueva migración.

## Puntos de atención
- La auth usa **email sintético** por rol (ver `docs/ARCHITECTURE.md`). No cambiar el patrón sin migrar usuarios.
- `pg_cron` ejecuta `close_due_sessions()` cada minuto: no deshabilitar sin alternativa.
- Secretos sólo del lado servidor (Supabase secrets / Edge Functions). El cliente usa claves *publishable*.

## Contactos de plataforma
- Supabase (base, auth, functions), Vercel (web), EAS/Expo (builds y tiendas), Mercado Pago (pagos).
Ver `docs/COSTOS-MUNICIPIO.md` para el modelo de costos y cobro.
