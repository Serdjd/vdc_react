# Feature: front QoL improvements 8–15

Second batch of front-end quality-of-life improvements from the owner-approved survey list
(items 8 to 15): stale history after save/delete, localized error and not-found screens, rehearsal
detail back link and agenda navigation, item tags on create and in read mode, native date/time
pickers for rehearsals, holder identity for returns and member holdings, wider search/filters and
no unattached inactive catalog entries in edit forms.

## Specs

S1. Tras crear o borrar un ensayo, la navegación usa `replace`: «atrás» no debe volver al
    formulario enviado ni a la ruta muerta de un ensayo borrado.

S2. Existen pantallas localizadas de error y 404: `src/app/[lng]/error.tsx` (client, dentro del
    layout con el proveedor de i18n, con botón de reintentar), `src/app/[lng]/not-found.tsx`
    (404 localizado con enlace de salida) y un `src/app/global-error.tsx` mínimo. Copy en es/en.

S3. El detalle de ensayo tiene enlace «Volver a ensayos»; `BackLink` deja de estar duplicado en
    ItemDetail/MemberDetail y pasa a una primitiva compartida. La agenda añade un enlace «Hoy»
    (`?date=${agenda.today}`) y un salto de mes/año, sin romper `?month=`, `?date=` y `?id=`.

S4. El panel de crear artículo permite elegir etiquetas (`TagEditor`) y envía `tagIds` al crear;
    el detalle del artículo muestra las etiquetas en modo lectura. El test que asumía que
    «Etiquetas» no aparecía en lectura se actualiza.

S5. Fecha y hora del ensayo con inputs nativos (`type="date"`, `type="time"`) en vez de texto
    `dd/mm/yyyy` y `hh:mm`; la duración también con selector de hora (`hh:mm`) y la conversión al
    contrato (`date` ISO, `duration` `HH:mm:ss`) se mantiene. La validación (fecha pasada, campos
    obligatorios) se conserva y los tests se actualizan.

S6. El backend expone `assignedToId` (id de la persona con la asignación activa, `null` si el
    artículo está libre) en el ítem; el front devuelve el artículo con ese id sin emparejar
    nombres, y el detalle de miembro calcula sus artículos asignados por id en vez de por nombre.
    Sin `assignedToId` (artículo libre) no se ofrece devolución.

S7. Búsqueda y filtros más completos: en Inventario la búsqueda cubre también categoría, ubicación
    y etiquetas, y hay un selector de orden (nombre A–Z / Z–A, categoría A–Z, estado A–Z); en
    Miembros la búsqueda cubre también teléfono y sección. Ambas listas ofrecen «Limpiar filtros»
    cuando hay búsqueda o filtro activo y distinguen «sin resultados por el filtro» de «no hay
    registros».

S8. Los formularios de edición (detalle de miembro, detalle de artículo) y el formulario de ensayo
    ofrecen solo entradas de catálogo activas más las ya asociadas al registro (marcadas como
    inactivas); nunca entradas inactivas no asociadas. Los formularios de creación siguen filtrando
    las inactivas.

S9. El comportamiento existente no cambia fuera de lo pedido: los tests actuales siguen verdes
    (salvo las aserciones que estas reglas reemplazan) y los bundles `es`/`en` mantienen las mismas
    claves.

## Tasks

| ID | Specs | Route | Commit |
| --- | --- | --- | --- |
| T1 | S6 (backend Banda: `assignedToId`) | worker | a284101 (Banda, PR #35) |
| T2 | S1, S2, S3, S5, S8 (ensayos y boundaries) | worker | 7eb6fd6 |
| T3 | S4, S6 (front), S7, S8 (ítems y miembros) | worker | c8af936 |

## Log

L1 (user, verbatim): «implementa del 8 al 15». Se refiere a los puntos 8–15 de la lista de mejoras
de calidad de vida presentada: (8) atrás deja ruta muerta tras crear/borrar, (9) sin error/404
localizados, (10) falta «Volver» en detalle de ensayo y navegación de agenda, (11) crear artículo
sin etiquetas y detalle las oculta, (12) fecha/hora de ensayo a mano, (13) devolución depende de
coincidir el nombre del tenedor, (14) búsqueda y filtros limitados, (15) formularios de edición
ofrecen entradas de catálogo desactivadas no asociadas.

L2 (user, decisión sobre el punto 13): «Backend + front» — añadir en Banda el id del poseedor
activo en el artículo para devolver siempre y calcular las pertenencias del miembro por id.

L3 (evidence, 2026-12-19): el contrato actual del ítem solo trae `assignedTo` (nombre) y
`assignedAt` (docs/api/auth-openapi.yaml:3582-3590); devolver exige
`PUT /items/assignments/{personId}/{itemId}/return`; `people.ts:68-75` empareja por nombre. La
duración del ensayo viaja como `duration` `HH:mm:ss` (docs/api/auth-openapi.yaml:3089-3095).
`RehearsalForm.tsx` usa `router.push` (único `push` junto al borrado de `RehearsalActions.tsx`).

L4 (evidence, 2026-12-19): T1 backend entregado en Banda `a284101` (PR #35): `assignedToId` en `InventoryItemResponse` desde la asignación activa; 3 tests nuevos, suite 442 en verde. T2 entregado en `7eb6fd6`: `router.replace` al guardar/borrar ensayo; `src/app/[lng]/error.tsx`, `not-found.tsx` y `global-error.tsx` localizados; `BackLink` compartido y enlace «Volver a ensayos»; agenda con «Hoy» y selectores de mes/año; `DateInput`/`TimeInput` nativos; venues/grupos del formulario de ensayo solo activos o ya asociados. Verificación: `biome check` 153 archivos, `tsc --noEmit` limpio, `vitest` 33 archivos / 340 tests, claves 564/564.

L5 (evidence, 2026-12-19): T3 entregado en `c8af936` (729 líneas añadidas / 88 borradas): etiquetas al crear artículo (`TagEditor` activo + `tagIds` en create) y chips en modo lectura del detalle; `assignedToId` en el contrato vendoreado y regenerado con `api:types`, `holderId` en la fila, devolución por `holderId` y `itemsOf` por id con fallback de nombre solo si `holderId` es null; búsqueda de Inventario por categoría/ubicación/etiquetas con orden y «Limpiar filtros», búsqueda de Miembros por teléfono/sección con «Limpiar filtros» y estados vacíos separados; edición de miembro/artículo solo con activas más las ya asociadas. Verificación: `biome check` 154 archivos, `tsc --noEmit` limpio, `vitest` 34 archivos / 359 tests, claves 572/572.
