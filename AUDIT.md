# AUDIT.md — Diagnóstico técnico

Auditoría del proyecto **Nueva ZEC Rafaela** (app de estacionamiento medido para la
Municipalidad de Rafaela). Clasificación por prioridad: **P0** bloqueante · **P1** alto
impacto · **P2** mejora importante · **P3** refinamiento. Estado: ✅ resuelto · ◻ pendiente.

## Qué resuelve el sistema (deducido del código)
Estacionamiento medido en vía pública. El vecino inicia sesión, carga saldo y, al estacionar,
ingresa el **número de box pintado en el cordón**. Se cobra **por minuto** (tarifa oficial
$581,68/h). Personas verificadoras controlan patentes y registran autos sin pago; un
administrador gestiona verificadores e infracciones desde la web.

Usuarios: **ciudadano** (DNI+contraseña), **persona verificadora** (código del admin),
**administrador** (único, web). Entidades: perfiles, vehículos, billetera, movimientos,
boxes, sesiones de estacionamiento, infracciones, auditoría.

## Hallazgos y estado

### Seguridad
- ✅ **P1** RLS activa en todas las tablas; verificada por tests (un usuario no accede a datos de otro, ni vía API directa).
- ✅ **P1** Toda la lógica de dinero y permisos del lado servidor (funciones `SECURITY DEFINER` con chequeo de rol). El cliente no es la barrera.
- ✅ **P1** Pagos idempotentes (`credit_wallet` por `mp_payment_id`) y webhook de Mercado Pago con **firma HMAC** validada.
- ✅ **P2** Sin saldo negativo posible (cobro acotado al saldo); una sola sesión activa por patente y por box (índices únicos parciales).
- ✅ **P2** Auditoría funcional (`audit_log`) con triggers: alta/estado de infracciones, cambios de rol, alta/regeneración de verificadoras. Inmutable desde la API; solo lee el admin.
- ✅ **P1** Throttle de registro **global** eliminado (migración 050000): permitía bloquear el alta de todos los vecinos. Verificado por test de regresión (`supabase/tests`).
- ◻ **P1 (bloqueante)** Altas sin límite por origen: implementado en la Edge Function `register-citizen` (5 por hora por IP) y `register_citizen` cerrado a `anon`. Probado en local con Deno + PostgreSQL 16 (`npm run test:smoke`, 10 aserciones). **Pendiente**: desplegar en Supabase y probar contra la plataforma real; no hay staging disponible (límite de proyectos gratuitos de la cuenta).
- ✅ **P2** `signup_log` eliminada (sólo guardaba marcas de tiempo del throttle retirado).
- ✅ **P2** Código de verificadora ya no se guarda: la columna `profiles.access_code` se eliminó (migración `20261205000000`). El código se muestra una sola vez al crear o regenerar; la contraseña queda hasheada en `auth.users`.
- ✅ **P2** Unicidad por DNI.
- ✅ **P3** `search_path` fijo en todas las funciones (incluye `extensions` para pgcrypto).
- ◻ **P1 (externo)** Habilitar *Leaked Password Protection* (HIBP) en Supabase Auth — toggle de dashboard.
- ◻ **P2 (externo)** Rate limiting de borde (Supabase Auth / Cloudflare) sobre endpoints de auth y RPC públicas.
- ◻ **P2** Secretos de Mercado Pago (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`) a cargar en Supabase para habilitar pagos reales.
- ℹ Advisor marca las funciones `SECURITY DEFINER` como "ejecutables por anon/authenticated": es **intencional** y cada función aplica su propia autorización (ver `docs/SECURITY.md`).

### Rendimiento
- ✅ **P1** Políticas RLS optimizadas: `auth.uid()` → `(select auth.uid())` (se evalúa una vez por consulta, no por fila). Advisor de `auth_rls_initplan` resuelto.
- ✅ **P2** Índices en todas las claves foráneas y rutas calientes.
- ✅ **P2** Cronómetro de sesión en el cliente; sincronización por Realtime (sin polling).
- ✅ **P2** `close_due_sessions()` (cron 1/min) sólo recorre sesiones activas. Ver `docs/ESCALABILIDAD.md`.

### Frontend / UX
- ✅ **P1** Identidad propia alineada a la marca oficial de Rafaela (amarillo #FBB600, carbón, acentos del isotipo). No copia a Santa Fe.
- ✅ **P1** Pantalla en blanco en web resuelta (desalineación react/react-dom; storage de Supabase apto para web; fuentes no bloqueantes).
- ✅ **P2** Responsive sin desbordes a 320–1920px; formularios centrados con ancho máximo en web.
- ✅ **P2** Estados de carga, vacío y error; `ErrorBoundary` global y ruta `+not-found`.
- ✅ **P3** Labels de accesibilidad en controles interactivos e inputs.
- ◻ **P2** Auditoría WCAG 2.2 AA completa con herramienta automática (axe) — **NO VERIFICADA** en este entorno.

### Datos
- ✅ Esquema normalizado, constraints (formato de patente, PIN/código, montos ≥ 0), claves foráneas con `on delete` explícito.
- ✅ Dinero en centavos (`bigint`), sin punto flotante.
- ✅ Migraciones versionadas y reproducibles en `supabase/migrations/`.

### Mantenibilidad / DevOps
- ✅ TypeScript estricto, `tsc --noEmit` sin errores.
- ✅ Build de producción reproducible (Expo export) + deploy en Vercel desde Git.
- ✅ `.env.example`; sin secretos versionados (`.gitignore` cubre `.env*`).
- ✅ **P2** CI/CD con checks automáticos en cada PR (`.github/workflows/ci.yml`: lint, typecheck, tests, expo-doctor, export web). Tests SQL incluidos en el job `sql`.

## Verificaciones ejecutadas (evidencia)
- Backend E2E (SQL, transacción revertida): **24 asserts PASS** en total entre cobro por minuto, RLS, idempotencia, auto-corte, auth DNI/código, auditoría.
- Web E2E (Playwright + Chrome): render y protección de rutas OK, **0 errores de consola**, responsive 320–1920 sin desbordes.
- Advisors Supabase (seguridad y rendimiento): revisados; hallazgos accionables resueltos; los restantes documentados.

## Pasada 2 (rama hardening/gubernamental-2026-12) — verificado
- ✅ `tsc --noEmit` sin errores.
- ✅ `expo export --platform web` compila (exit 0).
- ✅ Tests unitarios versionados en `tests/unit/` (Vitest): **20/20 PASS**: cobro por minuto (30 min = $290,84; 60 min = $581,68), redondeo, formato es-AR y validación de patentes.
- ✅ Color de splash e ícono adaptativo alineado a la paleta de Rafaela (`#FBB600`); README corregido (ya no dice "violeta").
- ✅ Búsqueda de secretos versionados: sólo placeholders (`xxx`). `.env` no está en git.
- ◻ **NO VERIFICADO / NO VERSIONADO**: los tests SQL (24 asserts) y E2E Playwright de la pasada previa viven en `/tmp`, fuera del repo. Deben portarse sin credenciales antes de declararlos parte de la suite.
- ✅ Lint: `eslint.config.js` presente; `npm run lint` sin errores ni warnings.
- ◻ **NO VERIFICADO**: axe/WCAG, Lighthouse, pruebas en dispositivo.
- ◻ **Recomendación**: la contraseña de admin se compartió en una conversación; rotarla en Supabase Auth antes de cualquier piloto.
