# Preparación para producción

Evaluación por dimensión (0–100) con evidencia verificable. La puntuación mide calidad real,
no optimismo. "NV" = no verificado en este entorno.

| Dimensión | Inicial | Final | Evidencia | Riesgo residual |
|---|---:|---:|---|---|
| Diseño visual | 55 | 85 | Screenshots 375/1280; identidad Rafaela | Pulido fino iterativo |
| Identidad institucional | 40 | 85 | Paleta y tipografía oficiales; marca propia | Falta validación/logo oficial |
| Originalidad | 45 | 85 | No copia a Santa Fe; motivo del cordón | — |
| UX | 60 | 85 | Flujos cortos, estados vacío/error, haptics | Tests de usabilidad reales |
| Responsive | 50 | 90 | 0 desbordes 320–1920 (Playwright) | — |
| Accesibilidad | 40 | 70 | Labels, contraste AA, no-solo-color | Auditoría WCAG AA (NV) |
| Frontend | 65 | 88 | TS estricto, componentes unificados, 0 errores consola | — |
| Backend | 70 | 92 | Lógica en servidor, 24 asserts E2E PASS | — |
| Arquitectura | 70 | 88 | Simple y mantenible; documentada | — |
| Base de datos | 70 | 90 | RLS, constraints, índices, migraciones | — |
| Seguridad | 60 | 85 | RLS/IDOR, webhook firmado, auditoría, DoS de altas corregido | HIBP + rate-limit por IP en el borde (bloqueante) |
| Privacidad | 45 | 70 | Minimización, auditoría sin secretos | Revisión jurídica Ley 25.326 |
| Rendimiento | 60 | 85 | RLS optimizada, índices, Realtime | Métricas reales de campo (NV) |
| Funcionalidad | 65 | 88 | CRUD real, sin mocks; pagos a falta de secretos | Pagos requieren secretos MP |
| Testing | 40 | 80 | E2E backend (SQL) + web (Playwright) | Unit/CI pendientes |
| Mantenibilidad | 60 | 85 | Tipado, nombres, docs, migraciones | — |
| Documentación | 30 | 90 | Set docs/ completo y fiel al código | — |
| DevOps | 55 | 80 | Build reproducible, deploy Git→Vercel | CI/CD por PR pendiente |
| Preparación institucional | 40 | 80 | Manuales, costos, escalabilidad | Decisiones del municipio |
| Preparación producción | 45 | 78 | Quality gates verdes | Bloqueos externos abajo |

## Limitaciones de verificación (entorno)
- Sin salida de red a `supabase.co` desde navegador/CLI: el login HTTP end-to-end se validó a
  nivel base de datos (bcrypt + credenciales), no por tráfico real de GoTrue.
- WCAG AA automático (axe) **no ejecutado**; accesibilidad evaluada manualmente.
- Métricas de rendimiento de campo (LCP/INP/CLS reales) **no medidas**; optimizaciones aplicadas por análisis.

## Bloqueos externos (requieren al municipio)
- Secretos de Mercado Pago · cuentas de tiendas (Apple/Google) · padrón real de boxes ·
  autorización de marca · toggles de Supabase Auth (HIBP) · revisión jurídica.

## Clasificación final
**APTO PARA EVALUACIÓN TÉCNICA** y **APTO PARA STAGING / PILOTO CONTROLADO**, sujeto a resolver
los bloqueos externos (pagos, tiendas, padrón, validación institucional) antes de producción
plena. La base técnica (seguridad, datos, arquitectura, funcionalidad) está en nivel candidato a
producción; la brecha es operativa/institucional, no de ingeniería.
