# Feature: front-end quality-of-life fixes (the "arreglar ya" set)

Six front-end fixes from the QoL survey the owner approved with «empezamos con la parte de
arreglar ya»: reach the rehearsal edit screen, the agenda selection visible at md-xl, candidate
read failures shown as unavailable, success confirmation after saving, confirmation for
destructive actions, and form errors shown next to the form that failed.

## Specs

S1. El detalle de un ensayo ofrece un enlace «Editar» a `/[lng]/dashboard/rehearsals/[id]/edit`,
    visible solo cuando `detail.viewer.mayMark` (misma regla de permiso que las acciones del
    ensayo). La pantalla de edición deja de ser inalcanzable desde la UI.

S2. En la agenda, la hoja de detalle del ensayo seleccionado se muestra también entre `md` y
    `xl`: seleccionar una fila en la lista `md+` pinta su detalle, no solo en `xl`.

S3. Si la lectura de candidatos de la convocatoria falla (`candidates === null`), el panel de
    convocatoria muestra un mensaje de «no disponible» en lugar de aparecer vacío como si no
    quedara nadie por convocar. Clave nueva en ambos locales.

S4. Tras un guardado exitoso los formularios confirman con una línea de estado visible
    (`role="status"`, tono ok) junto al formulario, y el error sigue con `ErrorBanner`. Cobertura:
    Ajustes (entradas y categorías: desactivar/reactivar/renombrar/crear), detalle de artículo
    (editar datos, asignar, devolver, cambiar estado, cambiar ubicación), crear artículo en
    Inventario, crear y editar miembro, perfil (instrumentos) y hoja del ensayo (asistencia y
    respuesta). El formulario de ensayo y el borrado navegan al guardar y no necesitan línea.

S5. Las acciones destructivas piden confirmación explícita (diálogo con cancelar y confirmar,
    reutilizando el patrón existente de la hoja de confirmación): desactivar una entrada o sección
    en Ajustes, «Devolver al depósito» en el detalle de artículo y cancelar un ensayo (transición
    a CANCELLED). El resto de acciones (reactivar, renombrar, asignar, estado, ubicación, iniciar,
    cerrar, reabrir) no se confirman de más.

S6. En Ajustes y en el detalle de artículo el `ErrorBanner` aparece en la tarjeta/formulario que
    falló, no en un único banner arriba de toda la página; cada formulario identifica su ámbito en
    el estado de la acción.

S7. El comportamiento existente no cambia fuera de lo pedido: los tests actuales siguen verdes y
    los bundles `es`/`en` mantienen el mismo conjunto de claves.

## Tasks

| ID | Specs | Route | Commit |
| --- | --- | --- | --- |
| T1 | S1, S2, S3 (+ confirmación de cancelar ensayo y estado de asistencia/respuesta de S4/S5) | worker | 503407d |
| T2 | S4, S5, S6 en Ajustes, Artículo, Inventario, Miembros y Perfil | worker | eb44df0 |

## Log

L1 (user, verbatim): «empezamos con la parte de arreglar ya». Se refiere a los seis puntos de la
lista presentada como «Primero lo que rompe o engaña (arreglar ya)»: (1) editar ensayo
inalcanzable, (2) agenda muerta entre `md` y `xl`, (3) candidatos caídos que parecen vacíos,
(4) guardar no confirma nada, (5) acciones destructivas sin confirmación, (6) errores fuera de
pantalla.

L2 (evidence, 2026-12-17): mapa de implementación del reconocimiento: la ruta
`/dashboard/rehearsals/[id]/edit` existe sin enlaces (`RehearsalForm.tsx`, `RehearsalActions.tsx`);
la hoja de la agenda está en `hidden xl:block` (`RehearsalAgenda.tsx:452`) mientras la lista `md+`
selecciona desde `md`; `available = candidates ?? []` en `RehearsalActions.tsx:137`; las acciones
vuelven a `idle` sin feedback y no hay primitiva de estado/confirmación en `src/component/ui`
(solo la hoja local `Sheet` de `RehearsalActions.tsx:474-529`); los banners de Ajustes y del
detalle de artículo están arriba de toda la página (`Settings.tsx:73-82`, `ItemDetail.tsx:260-268`).

L3 (evidence, 2026-12-17): T1 entregado en `503407d` (899 líneas añadidas: enlace «Editar» con `mayMark`, hoja de agenda `hidden md:block`, aviso de candidatos no disponible, primitivas `status-line.tsx` y `confirm-dialog.tsx`, confirmación al cancelar ensayo, feedback de asistencia y respuesta). T2 entregado en `eb44df0` (1.387 líneas añadidas / 248 borradas: las acciones devuelven `scope` y `status:"success"`; `StatusLine` y `ErrorBanner` por formulario en Ajustes, detalle de artículo, Inventario, Miembros, detalle de miembro y Perfil; confirmaciones de desactivar entrada/sección/categoría y de devolver al depósito con `ConfirmDialog`). Ambos cortes superan el orientativo de ~400 líneas y quedan registrados aquí; el troceado de entrega se decide al publicar. Verificación: `biome check` 146 archivos limpio, `tsc --noEmit` limpio, `vitest` 30 archivos / 328 tests; claves i18n 558/558.
