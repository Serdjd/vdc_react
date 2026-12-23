# Feature: invitations view (sent, pending, accepted, expired, revoked) with undo

A dashboard view to see every invitation sent, its state (pending, accepted, expired or revoked)
and to undo a pending invitation when it was sent by mistake.

## Specs

S1. `GET /invites` (ADMIN y GROUP_LEADER) devuelve todas las invitaciones con su estado derivado:
    `PENDING` (sin usar, sin revocar y no caducada), `ACCEPTED` (`used_at` presente), `EXPIRED`
    (caducada sin usar) o `REVOKED` (`revoked_at` presente). Cada elemento:
    `{ id, token, inviteeMail, groupId, groupName, createdBy, createdAt, expiresAt, acceptedAt, revokedAt, status }`.

S2. `DELETE /invites/{id}` (ADMIN y GROUP_LEADER) deshace una invitación no aceptada: marca
    `revoked_at` (migración V9 añade la columna) y devuelve su resumen ya `REVOKED`. Una invitación
    aceptada o ya revocada responde 400 con detalle; una desconocida 404; un músico 403. Un token
    revocado ya no sirve para registrarse (`validateToken`/`consumeToken` lo rechazan) y volver a
    invitar al mismo correo tras deshacerla funciona de nuevo.

S3. Nueva vista `/[lng]/dashboard/invitations` para ADMIN y GROUP_LEADER: lista cada invitación
    (correo, sección si la tiene, estado, fecha de creación, caducidad o aceptación) en filas para
    móvil y tabla desde `md`; distingue vacío, no disponible y sin permiso; en las pendientes
    muestra su enlace de registro.

S4. Desde la vista se puede «Deshacer» una invitación pendiente (o caducada) con confirmación
    explícita; la acción llama a `DELETE /invites/{id}`, revalida y muestra confirmación de éxito
    o el error junto a la fila. Las aceptadas y ya revocadas no ofrecen deshacer.

S5. «Invitaciones» aparece en la navegación (rail y pills) solo para ADMIN y GROUP_LEADER; el
    layout del dashboard pasa el permiso desde el rol del usuario.

S6. El comportamiento existente no cambia: tests actuales verdes (salvo las aserciones que estas
    reglas reemplazan) y bundles `es`/`en` con las mismas claves.

## Tasks

| ID | Specs | Route | Commit |
| --- | --- | --- | --- |
| T1 | S1, S2 (backend Banda) | worker | 3f51e42 (Banda, PR #40) |
| T2 | S3, S4, S5 (front vdc_react) + contrato vendoreado | worker | 171bf0f |

## Log

L1 (user, verbatim): «Añade una vista para poder ver las invitaciones enviadas, ver cuales están
pendientes, aceptadas y poder deshacer la invitación por si se equivocan».

L2 (evidence, 2026-12-21): hoy `token` guarda `invitee_email`, `group_id`, `created_by`,
`created_at`, `expired_at`, `used_at`; no existe columna de revocación, ni endpoint de listado, ni
endpoint para deshacer (`InvitationController` solo tiene `POST /invite` con
`@PreAuthorize("hasAnyRole('ADMIN','GROUP_LEADER')")`). `TokenService.validateToken` comprueba
caducidad y consumo; `findLiveInvitationsByEmail` devuelve `used_at IS NULL`. En el front no existe
ruta ni copy de invitaciones; la navegación (`Sidebar.tsx` SECTIONS + SectionPills) tiene cinco
secciones fijas y `DashboardShell` no recibe rol; `layout.tsx` del dashboard ya lee `currentUser()`
para el nombre. La última migración Flyway es V8.

L3 (evidence, 2026-12-21): T1 entregado en Banda `3f51e42` (PR #40): migración `V9__token_revocation.sql`, `GET /invites` con estados derivados (ACCEPTED > REVOKED > EXPIRED > PENDING) y orden más reciente primero, `DELETE /invites/{id}` (400 aceptada/ya revocada, 404 desconocida, 403 músico), token revocado rechazado en registro y reinvitación liberada; 24 tests nuevos, suite 517 verde. T2 entregado en vdc_react `171bf0f`: contrato vendoreado + `api:types`, wrappers `listInvitations`/`revokeInvitation`, lector `invitationRows`, ruta `/[lng]/dashboard/invitations` con gate de rol (no lee la lista si no es gestor), vista con filas móvil/tabla, chips de estado, enlace de registro en pendientes, «Deshacer» con `ConfirmDialog` y feedback por fila, y entrada «Invitaciones» en rail y pills solo para ADMIN/GROUP_LEADER. Verificación: `biome check` 169 archivos, `tsc --noEmit` limpio, `vitest` 41 archivos / 450 tests, claves i18n 625/625.
