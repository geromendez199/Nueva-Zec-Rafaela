# Seguridad

Referencias: OWASP Top 10, OWASP API Security Top 10, OWASP ASVS. Este documento lista los
controles implementados y los riesgos residuales conocidos. No declara certificación ni
conformidad legal.

## Controles implementados
- **Autorización del lado servidor.** Cada operación sensible es una función `SECURITY DEFINER`
  que verifica rol/propiedad con `auth.uid()`. El cliente no decide permisos.
- **RLS en todas las tablas.** Un usuario sólo ve y modifica lo propio; el admin lo que le
  corresponde. Verificado con tests de acceso permitido/denegado, incluso llamando la API directa (anti-IDOR/BOLA).
- **Mínimo privilegio.** `credit_wallet` y funciones internas: sólo `service_role`. Columnas
  sensibles de `profiles` (rol) no son editables por el usuario (grant por columna).
- **Pagos.** Webhook de Mercado Pago con **firma HMAC-SHA256** validada; el estado y el monto se
  leen de la API de MP (no del body); acreditación **idempotente** por `mp_payment_id`.
- **Integridad de datos.** Saldo nunca negativo; una sesión activa por patente/box (índices
  únicos parciales); dinero en centavos; constraints de formato (patente, código, montos).
- **Auditoría.** `audit_log` registra acciones sensibles (infracciones, roles, verificadoras)
  con actor, entidad, fecha y detalle. Inmutable desde la API; sólo lee el admin. No registra
  contraseñas ni secretos.
- **Secretos.** `.env*` fuera del repo; claves públicas (publishable) en el cliente; service_role
  y tokens de MP sólo en el servidor (Edge Functions / Supabase secrets).
- **Inyección.** Sin SQL dinámico con concatenación de entrada; `search_path` fijo en funciones.
- **Altas.** Sin throttle global: un contador compartido permitía bloquear el registro de todos los vecinos (corregido en la migración 050000). El límite por origen se implementa en el borde (ver riesgos).

## Nota sobre advisors de Supabase
El linter marca las funciones `SECURITY DEFINER` como "ejecutables por anon/authenticated".
Es **intencional**: son la API de negocio y **cada una aplica su propia autorización** antes de
actuar (chequeo de rol o de propiedad). `register_citizen` es deliberadamente pública (alta de
vecinos). Su abuso se controla con la unicidad de DNI y, antes de producción, con rate limiting por IP en el borde.

## Riesgos residuales / pendientes (externos)
- ◻ **Leaked Password Protection (HIBP)**: habilitar en Supabase Auth (toggle de dashboard).
- ◻ **Rate limiting de borde (bloqueante para producción)**: `register_citizen` es un RPC público que
  no recibe la IP del cliente, por lo que no puede limitarse por origen desde SQL. Requiere una Edge Function
  `register-citizen` con límite por IP (hash). **Implementado y probado en local** (Deno + PostgreSQL), **no desplegado** en Supabase: falta prueba en la plataforma real.
- ◻ **Fortaleza de contraseña**: mínimo 6 caracteres; evaluar una política más estricta y 2FA
  para el admin.
- ◻ **Headers/CSP** del sitio web: configurar en Vercel para la superficie web.
- ◻ **Revisión jurídica** (Ley 25.326) de tratamiento de datos personales antes de producción.
- ◻ Secretos de Mercado Pago a cargar para habilitar pagos.

## Modelo de autenticación (resumen)
- Ciudadano: `dni<DNI>@ciudadano.zec` + contraseña (bcrypt en Supabase Auth).
- Verificadora: `<codigo>@verificador.zec` + código (bcrypt). El código lo genera y entrega el admin.
- Admin: email real + contraseña; acceso sólo por `/admin` (web).
