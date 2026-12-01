# Escalabilidad — Nueva ZEC Rafaela

Objetivo: operar con comodidad para **~100.000 usuarios registrados** y picos de
**miles de estacionamientos activos en simultáneo** (horarios comerciales de Rafaela).

## Por qué aguanta

### 1. La base de datos hace poco trabajo por operación
- Estacionar/cortar son **una sola llamada RPC** (`start_parking`/`stop_parking`) que
  resuelve todo en una transacción. No hay N+1 ni lógica de dinero en el cliente.
- Índices en todas las rutas calientes: `parking_sessions(user_id, started_at)`,
  índices únicos parciales para "una sesión activa por patente / por box"
  (garantía de consistencia + búsqueda O(log n)).
- Dinero en `bigint` centavos: sin errores de punto flotante, comparaciones baratas.

### 2. El cobro no escanea toda la tabla
- `close_due_sessions()` (cron, 1/min) sólo recorre sesiones **activas** (miles, no millones).
  Si hiciera falta, se indexa `where status='active'` y se paginan los cierres.
- El 99% de las filas (sesiones finalizadas) nunca se tocan en el camino caliente.

### 3. Realtime en vez de polling
- La app se suscribe por **Realtime** a `wallets` y `parking_sessions` **filtrado por `user_id`**.
  Cada dispositivo escucha solo lo suyo → nada de miles de apps golpeando la API cada segundo.
- El cronómetro de la sesión corre **en el teléfono** (no consulta al server cada segundo).

### 4. Pagos desacoplados e idempotentes
- La acreditación ocurre en el **webhook** de Mercado Pago, no en el request del usuario.
- `credit_wallet` es **idempotente** por `mp_payment_id` (reintentos de MP no duplican saldo).

## Palancas de crecimiento (en orden, según métricas reales)

1. **Connection pooling:** usar el endpoint *Transaction pooler* (PgBouncer, incluido en Supabase)
   para las Edge Functions → miles de conexiones lógicas sobre pocas físicas.
2. **Plan de cómputo:** Supabase permite subir el tamaño de instancia (Small → Large → XL)
   sin cambiar una línea de código. Rafaela arranca cómoda en **Pro/Small**.
3. **Archivado:** mover sesiones finalizadas de +12 meses a una tabla histórica
   (`parking_sessions_archive`) para mantener liviana la tabla caliente.
4. **Lecturas:** read replicas si los reportes del municipio pesan sobre la operación.
5. **Rate limiting** en las Edge Functions (por usuario) para blindar ante abuso.

## Capacidad estimada (orden de magnitud)

| Métrica | Supuesto | Resultado |
|---|---|---|
| Usuarios registrados | 100.000 | filas triviales para Postgres |
| Estacionamientos activos pico | ~5.000 | cron recorre 5.000 filas/min: milisegundos |
| Inicios de estacionamiento pico | ~50/seg | 1 RPC c/u; holgado en Pro/Small con pooler |
| Escrituras de cobro | 1 por cierre | batcheadas por el cron |

> Regla práctica: el cuello de botella llega por **conexiones**, no por datos. Con pooler +
> un escalón de cómputo, la operación de una ciudad como Rafaela queda muy holgada.
