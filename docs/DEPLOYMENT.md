# Despliegue y rollback

## Componentes a desplegar
1. **Backend (Supabase)** — esquema, funciones, RLS, cron, Edge Functions.
2. **App móvil (EAS)** — Android e iOS a las tiendas.
3. **Web (Vercel)** — panel admin `/admin` y preview; opcional para la app de ciudadano.

## 1. Backend (Supabase)
```bash
supabase link --project-ref <REF>
supabase db push                 # aplica migraciones de supabase/migrations
supabase db execute --file supabase/seed.sql   # SOLO dev: boxes de prueba
supabase functions deploy create-topup mp-webhook topup-return
supabase secrets set MP_ACCESS_TOKEN=... MP_WEBHOOK_SECRET=...
```
Variables provistas por la plataforma: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
En Mercado Pago, configurar el webhook a `https://<REF>.supabase.co/functions/v1/mp-webhook` (evento *payments*).

### Ambientes
Usar un **proyecto Supabase separado** para staging y otro para producción. No compartir datos.
`pg_cron` y extensiones (`pgcrypto`, `pg_cron`) deben estar habilitadas en cada proyecto.

## 2. App móvil (EAS)
```bash
npm i -g eas-cli && eas login
eas build --platform all --profile production
eas submit --platform all --profile production
```
Requiere Apple Developer Program y Google Play Console (cuentas del municipio). Config en `eas.json` y `app.json`.

## 3. Web (Vercel)
- Proyecto conectado al repo; build command `npx expo export --platform web`, output `dist` (en `vercel.json`).
- Variables de entorno en Vercel: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Cada push a `main` dispara un deploy. Recomendado: configurar **security headers** y CSP en Vercel.

## Rollback
- **Web (Vercel):** promover un deployment anterior (dashboard o `vercel rollback`). Inmediato.
- **App (EAS):** publicar un *EAS Update* con el bundle anterior, o enviar una nueva build. Las
  versiones ya instaladas se revierten por OTA.
- **Backend (Supabase):** las migraciones son aditivas. Para revertir un cambio, escribir una
  migración compensatoria (no `reset`). Restaurar datos desde backup sólo ante incidente grave
  (ver `docs/BACKUP_AND_RECOVERY.md`).

## Checklist pre-deploy
- [ ] `npx tsc --noEmit` sin errores · `npx expo export --platform web` OK.
- [ ] Migraciones aplicadas en staging y verificadas.
- [ ] Secretos cargados (MP) y webhook configurado.
- [ ] Tarifa y padrón de boxes reales cargados en `app_config` / `parking_boxes`.
- [ ] Sin `.env` versionado.
