# Feature: profile photos, editable self profile and the unused account endpoints

QoL items 16, 17 (every zero-caller endpoint except the rehearsal venues) and 18 from the
owner-approved survey: photo upload and member avatars, self-editing of name/phone/email, member
attendance in the member detail, an Accounts card from `GET /users/`, and appointing/removing a
section leader from Settings.

## Specs

S1. Fotos (punto 16): el perfil permite subir tu foto con `PUT /members/me/photo` (multipart
    `image`, JPEG/PNG/WebP hasta 5 MB) con feedback de éxito y errores; la foto se pinta en tu
    perfil; la lista de miembros y el detalle de miembro muestran avatar (foto vía proxy
    `/api/members/{id}/photo` con fallback a iniciales). El backend expone `photoPath` (nullable)
    en `PersonResponseDto` para que el front sepa qué miembros tienen foto.

S2. Perfil editable (punto 18): el perfil muestra tus datos (nombre completo, teléfono, correo) y
    permite editarlos con un nuevo `PUT /members/me/profile` en Banda `{fullName, phone, email}`:
    nombre no vacío; teléfono no vacío, ≤12 caracteres y libre por dígitos salvo el propio;
    correo con formato válido y único salvo el propio; actualiza persona y usuario en una
    transacción y responde `MemberProfileResponse` ampliado con `email`. Tras cambiar el correo la
    sesión sigue viva mediante la rotación del refresh token (atado al id de usuario).

S3. Asistencia de un miembro (punto 17): el detalle de miembro pinta su tarjeta de asistencia a
    ensayos con `GET /members/{id}/profile`, reutilizando la tarjeta de estadísticas del perfil.

S4. Cuentas (punto 17): Ajustes muestra a los ADMIN una tarjeta «Cuentas» de solo lectura con
    `GET /users/` (nombre, correo, rol y estado activo); para el resto no se muestra.

S5. Referente de sección (punto 17): en Ajustes, y solo para ADMIN (el backend exige ADMIN),
    cada sección permite nombrar referente (`PUT /groups/{id}/leader` con `{personId}`) y quitarlo
    (`DELETE /groups/{id}/leader`), eligiendo entre los miembros elegibles de esa sección (con
    cuenta de usuario y rol músico), con feedback de éxito y errores; los rechazos de regla de
    `GroupManagementService` responden 400 con detalle en lugar de 500.

S6. Alcance: los locales de ensayo (`rehearsal-locations`) quedan fuera por decisión del owner.

S7. El comportamiento existente no cambia fuera de lo pedido: los tests actuales siguen verdes y
    los bundles `es`/`en` mantienen las mismas claves.

## Tasks

| ID | Specs | Route | Commit |
| --- | --- | --- | --- |
| T1 | S1/S2/S5 (backend Banda) | worker | cded5ad (Banda) |
| T2 | S1, S2 (front: multipart, foto, avatar, datos del perfil) | worker | 8bbb828 |
| T3 | S3, S4, S5 (front: asistencia, cuentas, referente) | worker | fcdd4b0 |
| T4 | hallazgos graves de la revisión (R1-001, R3-001, R4-001) + degradación de directorio | worker | 58bca22 |

## Log

L1 (user, verbatim): «16 y 18 completos. 17 todo menos locales de ensayo». Se refiere a los puntos
16 (fotos: subir y avatares), 17 (endpoints sin UI: perfil de miembro con asistencia, `GET /users/`,
líder de sección; excluidos los locales de ensayo) y 18 (perfil editable: nombre/teléfono/correo/
foto) de la lista de mejoras presentada.

L2 (evidence, 2026-12-20): backend actual: `PUT /members/me/photo` (multipart `image`, 5 MiB,
JPEG/PNG/WebP) y `GET /members/{id}/photo` existen; `PersonResponseDto` no expone foto; no existe
`PUT /members/me/profile`; `GET /users/` existe sin `@PreAuthorize`; `appointLeader`/`removeLeader`
ya existen en `endpoints/groups.ts` del front y en `GroupController` (ADMIN), pero
`GroupManagementService` lanza `IllegalStateException` para sus reglas (500 hoy). El JWT usa el
correo como `subject` y el refresh token se ata a `user_id`, así que rotar tras cambiar el correo
emite un token nuevo válido. El cliente del front es JSON-only: hace falta soportar `FormData`.

L3 (evidence, 2026-12-20): T1 backend en Banda `cded5ad`: `photoPath` en `PersonResponseDto`, `email` en `MemberProfileResponse`, `PUT /members/me/profile` (validaciones antes de mutar, prueba de supervivencia de sesión vía refresh token) y rechazos de regla de `GroupManagementService` a 400; 22 tests nuevos, suite 464 en verde. T2 en vdc_react `8bbb828`: cliente con `FormData`, `updateOwnProfile`/`uploadOwnPhoto`/`memberProfile`, perfil con teléfono/correo y editor de datos personales, subida de foto con validación de tipo/tamaño y `StatusLine`, primitiva `Avatar` con fallback a iniciales en lista y detalle de miembro. Verificación: `biome check` 160 archivos, `tsc --noEmit` limpio, `vitest` 37 archivos / 398 tests, claves 582/582.

L4 (evidence, 2026-12-20): durante T3 se cerró un hueco de contrato: `GET /users/` no traía `active`; se expuso `active: boolean` en `UserProfileResponse` (Banda `1a60368`, 465 tests; spec vendoreado + `schema.d.ts` regenerados). T3 entregado en `fcdd4b0`: `AttendanceCard` compartida entre Perfil y Detalle de miembro (asistencia vía `GET /members/{id}/profile` con degradación silenciosa si falla), tarjeta «Cuentas» solo ADMIN con `GET /users/` (nombre, correo, rol, activo/inactivo), y gestión de referente de sección solo ADMIN (`appointLeader`/`removeLeader` con candidatos músicos de la sección, feedback por fila y errores 400 con detalle). Verificación: `biome check` 162 archivos, `tsc --noEmit` limpio, `vitest` 38 archivos / 415 tests, claves i18n 597/597.

L5 (evidence, 2026-12-20): la revisión nativa de la línea `review-b6f420bf0b4f203c` terminó escalada (stop nativo): R1-001 (exposición de todas las cuentas en el payload RSC de Ajustes para no-ADMIN), R3-001 (límite de 1 MiB de Server Actions rechazando fotos de 1–5 MiB) y R4-001 (el render revalidado tras cambiar el correo usaba el token con el correo viejo y dejaba el perfil no disponible). Correcciones: `GET /users/` restringido a ADMIN en Banda (`2ea9002`, 466 tests); en `58bca22` — Ajustes solo lee/serializa el directorio para ADMIN (`includeDirectory`), lecturas fallidas del directorio devuelven null y se pinta «no disponible» (`noLeaderCandidatesUnavailable`), `experimental.serverActions.bodySizeLimit: "6mb"` en `next.config.ts` y rotación de sesión en `profile-details-action` antes de revalidar (con tolerancia a fallo). Verificación: `biome check` 163 archivos, `tsc --noEmit` limpio, `vitest` 39 archivos / 423 tests, `next build` OK (26 páginas), claves i18n 598/598.
