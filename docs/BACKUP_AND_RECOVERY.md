# Respaldo y recuperación

## Alcance
Los datos viven en Postgres administrado por Supabase. No hay servidores propios. El objetivo es
poder recuperar la operación ante borrado accidental, corrupción o incidente, sin pérdida relevante.

## Backups
- **Automáticos de Supabase**: según el plan del proyecto (el plan Pro incluye backups diarios y
  retención; confirmar en el panel del proyecto antes de producción). Documentar el RPO/RTO objetivo.
- **Point-in-time recovery (PITR)**: disponible como add-on en planes superiores; recomendado para
  un servicio municipal. Evaluar costo vs. requisito de recuperación.
- **Export manual periódico** (defensa en profundidad): `supabase db dump` a un almacenamiento del
  municipio, fuera de Supabase, con cifrado en reposo.

## Qué respaldar además de la base
- `supabase/migrations/**` (en Git) — reconstruye el esquema.
- Secretos (MP, service_role) — en un gestor de secretos del municipio, nunca en Git.
- Configuración de Edge Functions y del proyecto (`config.toml`).

## Recuperación ante incidente
1. Identificar alcance (tabla, rango temporal) desde `audit_log` y logs de Supabase.
2. Restaurar desde el backup/PITR más cercano **a un proyecto nuevo o rama**, verificar, y
   recién entonces promover. No restaurar "en caliente" sobre producción sin validar.
3. Reaplicar migraciones posteriores si corresponde (son aditivas).
4. Post-incidente: registrar causa y acción en un informe; revisar controles.

## Reglas
- **Nunca** `truncate`/`reset`/`drop` sobre tablas con datos reales.
- Cambios de esquema sólo por migración versionada.
- Probar la restauración al menos una vez antes de producción (un backup no probado no es un backup).

## Pendiente (a definir con el municipio)
- RPO/RTO objetivo · plan de backups externos · PITR sí/no · responsable de incidentes · frecuencia de pruebas de restore.
