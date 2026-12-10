# Design system — vdc_react

Sincronizado el 2026-11-29 contra `src/app/globals.css` y `src/component/ui/`. La versión anterior describía una paleta oscura (`#101922`, `#0f172a`, azules) que ya no existe en el proyecto: era el sistema previo al rework de papel. Todo lo de este documento sale de código en el repositorio, no de la memoria de nadie.

Fuente de tokens: `src/app/globals.css:11-40` (bloque `@theme` de Tailwind v4, así que cada `--color-*` genera utilidades `bg-*` / `text-*` / `border-*`).

## Color de superficie

| Token | Valor | Uso | Origen |
| --- | --- | --- | --- |
| `--color-canvas` | `#f7f5f0` | Fondo de página y del shell; también fondo del `Tag` neutro y hover de fila | `src/app/globals.css:12` |
| `--color-surface` | `#ffffff` | Tarjetas, riel de navegación, cabecera, campos, panel del selector | `src/app/globals.css:13` |
| `--color-raised` | `#ffffff` | Alias de `surface`; declarado, sin utilidad en uso | `src/app/globals.css:14` |
| `--color-border` | `#e2dccf` | Hairline: borde de tarjeta, divisores, fondo del `thead` | `src/app/globals.css:15` |
| `--color-border-strong` | `#97896f` | **Solo para límites de control**: campos, botones, panel del selector. 3.43:1 sobre tarjeta y 3.15:1 sobre papel, que es lo que pide WCAG 1.4.11; el hairline queda en 1.7:1 y no alcanza | `src/app/globals.css:19` |

El nombre `canvas` es deliberado: un color llamado `base` colisiona con la utilidad `text-base` de Tailwind.

## Color de texto y estado

| Token | Valor | Uso | Origen |
| --- | --- | --- | --- |
| `--color-ink` | `#1c1a16` | Texto y títulos | `src/app/globals.css:20` |
| `--color-ink-2` | `#5f594c` | Texto secundario, micro-etiquetas, placeholders | `src/app/globals.css:21` |
| `--color-green` | `#1f4a3d` | Único acento: acción primaria, navegación activa, anillo de foco, opción seleccionada | `src/app/globals.css:22` |
| `--color-green-soft` | `#e7ede9` | Lavado verde: botón tintado, hover de navegación, fondo de opción seleccionada | `src/app/globals.css:23` |
| `--color-ochre` | `#8a5a1f` | Lo que exige atención, como texto | `src/app/globals.css:24` |
| `--color-ochre-line` | `#b5732a` | Borde de etiqueta de aviso y anillo de paso actual | `src/app/globals.css:25` |
| `--color-ok` | `#2f7d50` | Éxito; declarado, sin utilidad propia en los componentes | `src/app/globals.css:26` |
| `--color-danger` | `#a83a2f` | Errores, botón de peligro, borde de campo inválido | `src/app/globals.css:27` |

Un solo acento. La jerarquía no se apoya en el contraste del marco sino en tipografía, espaciado y el verde de la ubicación activa.

## Tipografía

| Token | Valor | Uso | Origen |
| --- | --- | --- | --- |
| `--font-sans` | `"Manrope", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | Familia del `html` | `src/app/globals.css:32-34` |
| `--font-manrope` | `"Manrope", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` | Alias duplicado del anterior | `src/app/globals.css:35-37` |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace` | Códigos, fechas y cualquier cifra alineada | `src/app/globals.css:38-40` |

Escala en uso, sin tokens de tamaño: título de página `text-2xl font-semibold` (24); título de sección `text-base font-medium` (16); cuerpo `text-sm` (14) y `text-[15px]` en campos sobre móvil; micro-etiqueta `text-xs uppercase tracking-wide text-ink-2` (12); cifra alineada `tabular-nums`; código `font-mono text-xs`.

Las artboards usan pilas de sistema porque no pueden cargar fuentes remotas; en producción los mismos roles caen en Manrope vía `next/font`.

## Espaciado, radio y sombra

| Token | Valor | Uso | Origen |
| --- | --- | --- | --- |
| `--radius-field` | `9px` | Botones, campos, selector: todo control | `src/app/globals.css:29` |
| `--radius-card` | `10px` | Tarjetas, panel del selector, banner de error | `src/app/globals.css:30` |

No hay tokens de espaciado ni de sombra. El espaciado es la escala de Tailwind: `gap-6` entre bloques de página, `p-4 sm:p-5` dentro de tarjeta, `gap-3`/`gap-4` dentro de formulario, `px-5 py-3` en celda de tabla. La sombra aparece una sola vez, `shadow-2xl` en el panel flotante de `CustomSelect` (`src/component/ui/CustomSelect.tsx:373`); el resto de la interfaz separa con borde, nunca con sombra.

Puntos de quiebre en uso: `sm` 640, `md` 768 (el shell cambia aquí), `lg` 1024.

## Reglas de componente

| Regla | Origen |
| --- | --- |
| Control: `min-h-11 rounded-field border border-border-strong bg-surface px-3 py-2 text-[15px] text-ink placeholder:text-ink-2 md:text-sm`, foco `outline-2 outline-offset-1 outline-green`, deshabilitado `opacity-60`. El ancho lo pone quien lo usa | `src/component/ui/field.tsx:15-22` |
| Etiqueta: `text-ink-2 text-xs uppercase tracking-wide`; debajo, o `error` en `text-danger text-xs` con `role="alert"`, o `hint` en `text-ink-2 text-xs` | `src/component/ui/field.tsx:25`, `:35` |
| Botón: `min-h-11 rounded-field px-3 py-2 text-sm font-medium`, foco `outline-2 outline-offset-2 outline-green`, deshabilitado `cursor-not-allowed opacity-40`. Tres variantes: `tint` (`bg-green/10 text-green hover:bg-green/20`, por defecto), `solid` (`bg-green text-white`), `danger` (contorno: `border border-danger/40 text-danger hover:bg-danger/10`) | `src/component/ui/button.tsx:20-30` |
| `SubmitButton` deshabilita y cambia a `pendingLabel` con `useFormStatus`; toda la copia entra por prop, el componente no guarda cadenas | `src/component/ui/button.tsx:47-59` |
| `Card`: solo `rounded-card border border-border bg-surface`; el padding y el layout quedan en quien la usa. Sin variantes ni sombra | `src/component/ui/card.tsx:9` |
| Etiqueta (`Tag`): `inline-flex items-center rounded-sm border px-2 py-0.5 text-[11px] font-bold tracking-wide`. Tonos `ok` / `warn` / `danger` / `neutral`; `StatusTag` exige `label`, el color nunca es el único canal (WCAG 1.4.1) | `src/component/ui/tag.tsx:8-33` |
| `ErrorBanner`: `role="alert" rounded-card border border-danger/40 bg-danger/10 px-4 py-3`, mensaje `text-danger text-sm`, detalle `text-ink-2 text-xs` | `src/component/ui/error-banner.tsx:17-29` |
| Toda lista de opciones es `CustomSelect` (portal propio, `name` para la Server Action, copia por props), nunca un `<select>` nativo, para sobrevivir al `overflow-hidden` de una tarjeta | `src/component/ui/CustomSelect.tsx:110`, `:373` |
| Los campos de varios valores son `TagEditor`: chips con ✕ de 24×24 y un `hidden` por id | `src/component/ui/TagEditor.tsx:104-153` |
| Lista: filas reales por debajo de `md` (`ul divide-y`) y tabla desde `md` (`hidden md:table`). Nunca `min-w-[…]` dentro de `overflow-x-auto` | `src/component/dashboard/Inventory.tsx:381-455` |
| Ficha: `BackLink` primero, luego título con su código en mono y el racimo de etiquetas, después tarjetas de solo lectura y recién ahí el bloque editable. **Cada tarjeta editable nace cerrada** y se abre con un botón `Edit` | `src/component/dashboard/ItemDetail.tsx:110-115`, `:130-252` |
| Navegación: riel fijo desde `md` y píldoras horizontales por debajo; nunca drawer ni hamburguesa. El activo es `bg-green font-semibold text-white`, el inactivo `text-ink-2 hover:bg-green-soft hover:text-green` | `src/component/dashboard/Sidebar.tsx:93-98`, `:141` |
| Espera: `BandLoader` con el escudo de la banda y `LoadingScreen` en un `<output aria-live="polite">` | `src/component/ui/band-loader.tsx:11`, `src/component/ui/loading-screen.tsx:12` |

## La dirección adoptada

`design/vdc-rework/` guarda solo lo que se envía: la dirección elegida, el flujo de registro y el tablero de idiomas. Cada artboard declara su propia tira de tokens arriba del archivo. Las desviaciones son intencionales y nunca silenciosas.

| Artboard | Estrategia de paleta | Estrategia de tipografía |
| --- | --- | --- |
| `04-papel-homogeneo.html` | Una sola familia: papel de contenido (`#f7f5f0`), tarjetas y navegación en blanco, verde `#1f4a3d` para acción y ubicación activa. Ningún cromo oscuro | Escala editorial sobre papel (26–31) con micro-etiquetas en mayúsculas; cada par verificado AA (5.4–16.0) |
| `05-registro-multipaso.html` | Misma familia; el indicador de pasos agrega verde para lo hecho y ocre para el paso actual | Misma escala, una acción primaria por paso |
| `06-locales-es-en.html` | Misma familia, renderizada dos veces: es-ES y en | Misma escala, dimensionada para la cadena más larga del par |

Neutros declarados fuera del set, a propósito: `#ffffff` (texto del botón sólido), `#000000` y `#3b3327` (solo sombra). Ninguno pinta una superficie ni carga texto por su cuenta.

Nota de accesibilidad: las artboards de `design/vdc-rework/` usan `--line-strong:#cfc7b6` para bordes de control; producción usa `#97896f` porque `#cfc7b6` no llega a 3:1. Esa corrección vive en `src/app/globals.css:16-18` y manda sobre cualquier artboard.

## Base del auto-chequeo

Los colores y familias de arriba son los únicos que una artboard puede usar sin declarar desviación. Cada artboard se contrastó contra este archivo antes de entregarse, y las tiras de tokens de "La dirección adoptada" son las desviaciones declaradas. Contraste mínimo verificado en las artboards: 4.6:1 en texto pequeño y 3:1 en límites de control.
