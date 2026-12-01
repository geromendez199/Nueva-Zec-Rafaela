# Sistema de diseño

Definido en `src/lib/theme.ts` y aplicado con componentes en `src/components/ui.tsx`.
Objetivo: institucional, sobrio, legible, propio de Rafaela. La estética premium viene de la
tipografía, las proporciones y el espaciado, no de la decoración.

## Marca
Alineada a la identidad del Gobierno de Rafaela: **amarillo `#FBB600`**, **gris carbón** del
wordmark y los colores del isotipo (teal, verde, rojo, amarillo). Motivo propio: el **número
pintado en el cordón**. El escudo/logo oficial no se incluye: su uso requiere autorización del
municipio (propuesta pendiente de validación).

## Tokens de color
| Token | Hex | Uso |
|---|---|---|
| `primary` | `#2E2B2E` | marca/CTA principal, superficies oscuras |
| `accent` | `#FBB600` | acento (CTA secundario, login), texto oscuro encima |
| `onAccent` | `#2A2520` | texto sobre amarillo |
| `bg` | `#F8F6F2` | fondo |
| `card` | `#FFFFFF` | tarjetas |
| `text` / `muted` | `#2E2B2E` / `#6E6A66` | texto |
| `success` / `danger` | `#2E9E4B` / `#EF5342` | semánticos (verde/rojo del isotipo) |
| `teal` / `blue` / `petal*` | varios | acentos del isotipo (datos, estados) |

Contraste: carbón sobre amarillo y blanco sobre carbón cumplen AA para texto.

## Tipografía
**Montserrat** (tipografía institucional de Rafaela), pesos 400–900. Escala: título 40/26,
sección 17–22, cuerpo 15–17, metadatos 12–13. Números en `tabular-nums` para saldos y cronómetro.

## Espaciado, radios, elevación
- Espaciado base de 4: `xs 4 · sm 8 · md 16 · lg 24 · xl 32`.
- Radios: `sm 10 · md 16 · lg 22 · xl 28 · pill 999`.
- Sombras discretas; elevación reservada para la credencial y la tarjeta de sesión.

## Componentes (en `ui.tsx`)
`Screen`, `Header`, `Card`, `Button` (primary/accent/outline/danger/ghost), `Field`, `Txt`
(tipografía), `PlateBadge`, `ErrorText`. Estados: carga (ActivityIndicator/Primary "Cargando…"),
vacío (ícono + texto), error (ErrorBoundary + mensajes accionables). Haptics en acciones.

## Responsive
Mobile-first. En web los contenedores se centran con ancho máximo (login 440, pantallas 680,
panel admin 760) para no estirarse en monitores grandes. Verificado sin desbordes de 320 a 1920px.

## Accesibilidad
Labels en controles e inputs; no se depende sólo del color (íconos + texto en estados);
objetivos táctiles ≥ 44px; respeto del sistema. Pendiente: auditoría WCAG AA automática.
