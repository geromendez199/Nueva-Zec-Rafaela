# Manual administrativo

Para el administrador del sistema y las personas verificadoras.

## Administrador (web)
Ingreso: en una computadora, entrá a `https://<tu-dominio>/admin` con tu **email y contraseña**.
El admin no se usa desde la app del celular.

### Habilitar una persona verificadora
1. Pestaña **Verificadoras** → **Crear y generar código**.
2. Escribí el nombre de la persona. El sistema genera un **código** (ej. `ZEC3F9A2B7C1D`).
3. Entregale ese código. Con él ingresa a la app (opción **Soy personal**).
- Si se compromete un código, tocá **regenerar**: el anterior deja de funcionar.

### Gestionar infracciones
1. Pestaña **Infracciones**: ves cada auto sin pago registrado por las verificadoras
   (patente, fecha, box, quién lo controló, observaciones).
2. **Marcar enviada a guardas**: cuando pasás el caso a los guardas municipales para el acta.
3. **Anular**: si la infracción no corresponde.

> Toda acción sensible queda registrada en la auditoría (quién, qué, cuándo).

## Persona verificadora (app)
1. En el login, **Soy personal · ingresar con código**, y escribí tu código.
2. Ingresá una **patente**: el sistema dice **ESTÁ PAGANDO** o **NO ESTÁ PAGANDO**.
3. Si no paga, tocá **Registrar auto sin pago**, agregá observaciones si querés, y confirmá.
4. El caso queda en el panel del administrador para enviarlo a los guardas.

## Tareas del administrador de sistema (técnicas)
- Cargar la **tarifa** vigente y el **padrón de boxes** reales (ver `docs/DATABASE.md`).
- Cargar los **secretos de Mercado Pago** para habilitar pagos (ver `docs/DEPLOYMENT.md`).
- Revisar la **auditoría** ante un reclamo o incidente.
