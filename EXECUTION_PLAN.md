# EXECUTION_PLAN.md — Plan de ejecución

Estado vivo del trabajo de transformación a nivel production-ready. ✅ hecho · 🔄 en curso · ◻ pendiente.

## Hecho
- ✅ App Expo (Android/iOS) + web, con Expo Router y TypeScript estricto.
- ✅ Backend Supabase: esquema, RLS, funciones de negocio, Realtime, `pg_cron`.
- ✅ Auth por rol: ciudadano (DNI+contraseña), verificadora (código), admin (web).
- ✅ Flujo núcleo: estacionar por box, cobro por minuto, fin automático/manual, movimientos.
- ✅ Verificación de patentes + registro de infracciones + panel admin.
- ✅ Mercado Pago (Checkout Pro) con webhook firmado e idempotente.
- ✅ Identidad visual alineada a Rafaela; fix de pantalla en blanco (web).
- ✅ Hardening: RLS optimizada, índices de FK, auditoría con triggers, throttle de registro.
- ✅ Responsive 320–1920 sin desbordes; estados de carga/vacío/error; ErrorBoundary; 404.
- ✅ Migraciones versionadas; `.env.example`; sin secretos en el repo.
- ✅ Tests: backend E2E (SQL) y web E2E (Playwright). Quality gates: tsc OK, build OK.
- ✅ Documentación institucional (`docs/`, AUDIT, CHANGELOG, este plan).

## Pasada 2 (hecho)
- ✅ Tests unitarios versionados (`npm test`, 40/40 tras la auditoría: cobro, formato, patentes, duración y hora, validación de alta y configuración).
- ✅ Splash/ícono con paleta de Rafaela; README corregido.
- ✅ Build web y typecheck verificados.

## Auditoría técnica (fase 2)
- ✅ CI en cada PR (`.github/workflows/ci.yml`): `npm ci`, lint, typecheck, tests, expo-doctor y export web.
- ✅ Sin variables de Supabase, la app muestra un aviso con los nombres faltantes en lugar de pantalla en blanco (`src/lib/env.ts`, `src/lib/supabase.ts`, `src/app/_layout.tsx`). Verificado en navegador.
- ✅ Accesibilidad: axe (WCAG 2.0/2.1/2.2 A y AA) sin violaciones en login, registro, inicio, movimientos, estacionar, cargar saldo, vehículos, cuenta y editar datos. Se corrigieron roles de la barra de tabs y del ingreso de box. También sin violaciones con viewport de iPhone 15. Inspector (Patente, Box, Mis infracciones) y onboarding también sin violaciones, en escritorio y móvil, tras corregir el rol `tablist` de las pestañas y el contraste del botón Salir (`dangerText`). Admin web (login, infracciones y verificadoras) también sin violaciones, en escritorio y móvil. Con esto quedan escaneadas todas las pantallas accesibles.
- ✅ Tests de duración, hora y validación de entorno (40/40).
- ✅ Vulnerabilidades moderadas de producción (minimatch vía `@expo/fingerprint`): override anidado a `minimatch@11.0.10`. `npm audit --omit=dev`: 0. Verificado ejecutando el fingerprint del proyecto.
- ⛔ Quitar `expo-constants`: descartado. `expo-doctor` lo exige como peer dependency de un módulo nativo.

## Pendiente técnico (sin credenciales)
- ◻ Portar tests SQL y E2E de /tmp al repo, sin credenciales.
- ✅ Throttle global de registro eliminado (050000) + test de regresión.
- ✅ Límite de altas por IP en `register-citizen` (5/h por IP) + RPC cerrado a anon. Probado en local con Deno + PostgreSQL (smoke, 10 aserciones).
- ◻ Desplegar en Supabase y probar en la plataforma real (bloqueado: sin staging por límite de proyectos gratuitos).
- ✅ `signup_log` eliminada: no hay retención que mantener.
- ✅ ESLint configurado (`eslint.config.js`, `npm run lint`): 0 errores, 0 warnings. `expo lint` no corre en este entorno (proxy).
- ◻ Rediseño visual por pantallas según DESIGN_SYSTEM (pendiente; no se afirma como terminado).

## Pendiente (requiere decisión o credenciales del municipio)
- ◻ Cargar secretos de Mercado Pago en Supabase → habilita pagos reales.
- ◻ Habilitar *Leaked Password Protection* (HIBP) en Supabase Auth.
- ◻ Rate limiting de borde (Supabase Auth settings / Cloudflare) sobre auth y RPC públicas.
- ◻ Padrón real de boxes/zonas (reemplazar los de prueba) y confirmación de tarifa.
- ◻ Publicación en tiendas (Apple/Google) vía EAS con cuentas del municipio.
- ◻ Autorización de uso del escudo/logo oficial de Rafaela.
- ✅ CI/CD por PR (`.github/workflows/ci.yml`): lint, typecheck, tests, expo-doctor y export web.
- ✅ Tests SQL en CI (job `sql`, servicio Postgres 16): 67 asserts OK.
- ✅ Códigos de verificadora fuera de la base (migración `20261205000000`): la columna `access_code` se eliminó; el código se muestra una sola vez al crear o regenerar.
- ✅ Smoke test de `register-citizen` en CI (Deno + Postgres real): límite por IP, duplicados, validación y hash de IP. 10/10 OK. Crea y borra su propia base.
- ◻ Auditoría WCAG AA completa con herramienta automática + revisión manual asistida.
- ◻ Revisión jurídica de privacidad (Ley 25.326) antes de producción.

## Riesgos / bloqueos externos
- El entorno de desarrollo no tiene salida de red a `supabase.co` desde navegador/CLI: el login HTTP end-to-end se validó a nivel base de datos (hash bcrypt + credenciales), no por tráfico real.
- La app nativa (login social/pagos) se prueba en build de desarrollo (EAS), no en la preview web.
