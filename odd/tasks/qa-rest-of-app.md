# QA del resto de la aplicación

Los ensayos y la asistencia se probaron a fondo (`odd/tasks/rehearsals.md`, 48 de 49 casos). El resto de la web solo recibió un control de render y desborde, nunca una prueba funcional. Este documento cubre esa deuda.

## Specs

- **S1** — «has probado la web de arriba a abajo y funciona todo correctamente?» · «pues vamos con el qa del resto de apartados». El alcance es todo lo que no es ensayos: inventario, miembros, ajustes, registro e invitación, resumen, cierre de sesión y la sesión en esas rutas.
- **S2** — Cada bloque se prueba contra el back real con las cuentas de QA, en navegador real, y se cierra con evidencia: captura o texto de la respuesta, nunca «se ve bien».
- **S3** — Un defecto del front se corrige con su test y se re-ejecuta ese caso. Un defecto del back no se parchea ni se disimula: se reporta a la sesión del back con verbo, endpoint, request, respuesta y la línea del contrato.
- **S4** — Además de la función, cada bloque se mira a 375 y 1440 y se mide el contraste AA de lo que toque.
- **S5** — Los datos de prueba se crean con prefijo `QA ` y se anotan acá, para no confundirlos con datos reales ni con los de la QA de ensayos.

## Tasks

| ID | Tarea | Specs | Ruta | Estado |
| --- | --- | --- | --- | --- |
| Q1 | Inventario: lista, alta, ficha, edición, estado y ubicación, etiquetas, asignación e historial | S1-S5 | parent | en curso |
| Q2 | Miembros: lista, alta, ficha, edición, instrumentos que toca, federado | S1-S5 | parent | pendiente |
| Q3 | Ajustes: los seis catálogos, renombrar, desactivar, y su efecto en las otras pantallas | S1-S5 | parent | pendiente |
| Q4 | Registro en tres pasos e invitación | S1-S5 | parent | pendiente |
| Q5 | Resumen: métricas contra los datos reales | S1-S5 | parent | pendiente |
| Q6 | Cierre de sesión y expiración en rutas que no son ensayos | S1-S5 | parent | pendiente |
| Q7 | Cierre: contraste, anchos y registro de resultados | S1-S5 | parent | pendiente |

## Log

- **L1** — «pues vamos con el qa del resto de apartados». Se abre este documento porque el alcance es comparable al de ensayos y no cabe en un solo turno.
- **L2 — Q1 en curso: un defecto encontrado y corregido, cuatro casos verdes.** El listado muestra sus cinco columnas y 18 ítems; el alta por pantalla creó `QA Bombardino` (ítem 37, `instrument`, `available`); la asignación a un miembro funcionó de punta a punta —el back quedó en `status: assigned`, `assignedTo: QA Admin`—; y la edición de datos persistió el nombre nuevo.
  **Defecto `QA-F08`**: la pestaña **Uniformes estaba vacía**. El back devuelve `itemType: "costume"` para los uniformes y `inventoryType` solo reconocía `"uniform"`, así que los seis caían en «otro» y el filtro no mostraba ninguno. Corregido en `src/lib/dashboard/rows.ts` aceptando `costume` (y `uniform` por compatibilidad), con cuatro tests en `rows.test.ts`. Verificado: el filtro da 12 instrumentos y 6 uniformes sobre 18.
  **Pendiente de Q1**: cambiar estado, cambiar ubicación, devolver al depósito e historial — los tres primeros tienen su sección propia en la ficha, con un «Editar» cada una, y el historial ya existe como sección. Mis selectores de sección fallaban; la ruta que funciona es el botón siguiente al título.
  **Sin empezar**: Q2 miembros, Q3 ajustes, Q4 registro, Q5 resumen, Q6 sesión.