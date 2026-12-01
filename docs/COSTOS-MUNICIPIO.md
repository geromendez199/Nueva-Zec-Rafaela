# Costos de operación y propuesta de cobro al Municipio

> Precios de proveedores verificados en noviembre/diciembre de 2026. Conviene re-confirmarlos
> antes de firmar, porque cambian. Montos de proveedores en **USD**; la propuesta al municipio, en **ARS**.

## 1. Qué hay que pagar sí o sí (infraestructura + tiendas)

### Tiendas de aplicaciones (obligatorio para publicar)
| Concepto | Costo | Frecuencia |
|---|---|---|
| Apple Developer Program | USD 99 | por año |
| Google Play Console | USD 25 | **pago único** |

### Backend — Supabase
- El plan **Pro cuesta USD 25/mes** e incluye hasta **100.000 usuarios activos mensuales (MAU)**, con USD 10 de crédito de cómputo. <cite index="27-1,42-1">Supabase Pro cuesta $25/month y soporta hasta 100.000 MAU.</cite>
- Pasados los 100.000 MAU, cada usuario adicional cuesta muy poco: <cite index="34-1">Supabase Pro incluye 100K y luego cobra $0.00325 por cada usuario activo mensual adicional.</cite> Rafaela tiene ~133.000 habitantes, así que con una franja de usuarios activos por mes el costo extra es marginal (y se puede subir el cómputo sin tocar el código).
- Para una ciudad conviene subir un escalón de cómputo (instancia Small/Medium). Presupuestar **USD 25–75/mes** según carga real.

### App / builds — Expo (EAS)
- **No es obligatorio pagar**: el plan **Free** permite compilar (15 builds iOS + 15 Android por mes), suficiente para una app que se actualiza pocas veces al mes. <cite index="63-1">El plan Free de Expo incluye 15 builds de Android + 15 de iOS y 1.000 MAU de OTA.</cite>
- Si se quiere cola prioritaria y más updates OTA: <cite index="45-1">el plan Starter cuesta $19/month con $45 de crédito de build y updates para 3.000 MAU</cite>, y <cite index="47-1,49-1">el plan Production cuesta $199/month</cite> (recién necesario a gran escala).

### Pagos — Mercado Pago
- Sin costo fijo mensual. Cobra **comisión por transacción** sobre cada carga de saldo (varía según acreditación). Esa comisión se descuenta de cada recarga, no es un gasto de infraestructura.

## 2. Costo mensual estimado de infraestructura

| Escenario | Supabase | Expo (EAS) | Prorrateo tiendas | **Total USD/mes** |
|---|---|---|---|---|
| Lanzamiento / piloto | 25 | 0 (Free) | ~9 | **~34** |
| Operación ciudad (recomendado) | 25–75 | 19 (Starter) | ~9 | **~53–103** |
| Pico alto sostenido | 75–150 | 199 (Production) | ~9 | **~283–358** |

> El prorrateo de tiendas = (USD 99 Apple ÷ 12) + (USD 25 Google amortizado). La infraestructura
> real para Rafaela vive cómoda en la franja de **USD 50–100/mes**. Ver [ESCALABILIDAD.md](ESCALABILIDAD.md).

## 3. Propuesta de cobro al Municipio (modelo SaaS)

La idea: el municipio **no compra servidores ni contrata personal técnico**; paga un
abono mensual "llave en mano" que incluye infraestructura, mantenimiento, soporte y actualizaciones.

### Opción A — Abono mensual todo incluido (recomendada)
- **Implementación inicial (one-time):** carga de la tarifa real, padrón de boxes/zonas,
  identidad visual final, publicación en ambas tiendas, capacitación a inspectores.
- **Abono mensual:** incluye hosting (Supabase/Expo), cuentas de tiendas, monitoreo,
  backups, soporte y correcciones, y un pool de horas de evolución.
- El abono se fija como **infraestructura (USD ~50–100) + servicio profesional** (desarrollo,
  soporte, mantenimiento y SLA). Es el modelo estándar y el más predecible para un presupuesto público.

### Opción B — Comisión por transacción
- Un pequeño **fee por cada operación de estacionamiento o por cada recarga** (ej. un %
  o un monto fijo mínimo), con un piso mensual que cubra la infraestructura.
- Alinea el costo con el uso real: si se usa más, se recauda más. Útil si el municipio
  prefiere no comprometer un abono fijo alto.

### Opción C — Licencia anual + mantenimiento
- Pago anual de licencia de uso del software + un porcentaje anual de mantenimiento
  (típicamente 15–20% de la licencia). Menos flexible para evolución continua.

> **Recomendación:** Opción A. Da previsibilidad al municipio, cubre todos los costos
> reales con margen, y garantiza que la app "funcione siempre" (monitoreo + SLA).
> El número final en ARS se arma sobre: costo de infra (USD→ARS del mes) + horas de
> servicio profesional + margen. Conviene indexar el abono por inflación/tipo de cambio.

## 4. Qué garantiza el abono ("que funcione siempre")
- **Disponibilidad:** infra administrada (Supabase/Expo) con alta disponibilidad; monitoreo y alertas.
- **Backups** automáticos de la base de datos y plan de restauración.
- **Actualizaciones** de seguridad y de las apps en tiendas (cambios de Apple/Google).
- **Soporte** a vecinos e inspectores y corrección de incidentes dentro de un SLA acordado.
- **Escalado** sin corte: subir cómputo/pooler cuando crece el uso (ver ESCALABILIDAD.md).

## 5. Checklist de puesta en producción (lo que requiere decisión del municipio)
- [ ] Tarifa oficial por hora y reglas (cargar en `app_config`).
- [ ] Padrón real de boxes y zonas (reemplazar los de prueba).
- [ ] Alta de cuentas: Apple Developer, Google Play, Mercado Pago (a nombre del municipio o del prestador).
- [ ] Autorización para usar (o no) el **escudo/logo oficial** de Rafaela.
- [ ] Credenciales de producción de Mercado Pago + URL de webhook.
- [ ] Definición del modelo de cobro (A/B/C) y SLA.
