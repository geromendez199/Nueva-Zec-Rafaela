# CHANGELOG

Formato basado en Keep a Changelog. Fechas en hora de Argentina (UTC-3).

## [Unreleased] — hardening/gubernamental-2026-12

- Tests unitarios versionados (Vitest, 20 casos) para tarifa, patentes y formato.
- Splash e ícono adaptativo con la paleta de Rafaela (`#FBB600`).
- README corregido (identidad vigente).
- AUDIT y EXECUTION_PLAN actualizados: throttle global marcado como P1 abierto; tests E2E/SQL marcados como no versionados.

## [1.0.0] — 2026-12-01

Primera versión completa de Nueva ZEC Rafaela.

### Agregado
- App Expo (Android/iOS) + exportación web, con Expo Router y TypeScript estricto.
- Autenticación por rol:
  - Ciudadanos: registro e ingreso con **DNI + contraseña**.
  - Personas verificadoras: ingreso con **código** generado por el administrador.
  - Administrador único: acceso por la **web en `/admin`** con login propio.
- Flujo de estacionamiento: alta por **número de box pintado en el cordón**, cobro
  **fraccionado por minuto**, fin automático programable y corte manual.
- Billetera con carga de saldo por **Mercado Pago** (Checkout Pro); webhook firmado (HMAC) e idempotente.
- Movimientos (cargas y cobros) e historial.
- Verificación de patentes y registro de **infracciones** (pendiente/enviada/anulada).
- Panel administrador: alta y gestión de verificadoras (código), gestión de infracciones.
- Backend Supabase: RLS en todas las tablas, funciones `SECURITY DEFINER`, Realtime y
  `pg_cron` para el cierre automático de sesiones.
- **Auditoría funcional** (`audit_log`) con triggers para acciones sensibles.
- Identidad visual alineada a la marca de Rafaela (amarillo #FBB600, carbón, acentos del isotipo).
- Documentación institucional (`docs/`), AUDIT, EXECUTION_PLAN, manuales.

### Seguridad / rendimiento
- RLS optimizada con `(select auth.uid())` para no reevaluar por fila.
- Índices en todas las claves foráneas.
- Throttle de registro de ciudadanos (defensa en profundidad).
- `search_path` fijo en funciones; dinero en centavos (`bigint`).

### Corregido
- Pantalla en blanco en web: alineación de `react`/`react-dom` (error #527), storage de
  Supabase apto para web, y carga de fuentes no bloqueante.
- Ruteo: `/` dejaba de resolver al login (caía en `/admin`); se agregó un redirector por estado/rol.
- Tarifa cargada a la oficial de Rafaela ($581,68/h) fraccionada por minuto.

### Tarifa
- `app_config.price_per_hour_cents = 58168` ($581,68/h). 30 min = $290,84; 60 min = $581,68.
