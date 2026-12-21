# Feature: invitations ask only for the email; the signup asks for the section when needed

The invite form asked for the section of the invitee, which is meaningless when the person already
has a member record with a section (registration links by phone and keeps it). The invitation now
asks only for the email; a person who is not in the band yet states their section during signup.

## Specs

S1. `POST /invite` asks only for the email: `InvitationRequest.groupId` becomes optional and the
    Members invite panel sends only `inviteeMail` (no section control). An invitation without a
    group is stored with a null group; issuing the same pending invitation for the same email again
    returns the existing pending invitation.

S2. `POST /auth/signup` accepts an optional `groupId`. When a member with the phone already exists,
    the account links to it and keeps its section (any `groupId` is ignored). When no member exists,
    the section comes from the invitation's group if it has one, otherwise from the signup's
    `groupId`; missing, unknown or inactive section answers 400 with a detail.

S3. The signup wizard (`/[lng]/registry`) adds an optional section selector (active sections,
    CustomSelect) with helper copy saying it is only used when the person has no member record yet.
    The active sections catalogue is readable without a session so the public signup page can offer
    it.

S4. The Members invite panel drops the section control and keeps the email field, its validation,
    the issued registration link and the invite-another reset. Copies in both locales stay identical
    and no section copy is left orphaned in the invite form.

S5. Existing behaviour is unchanged elsewhere: linking by phone, keeping an existing section,
    invitation email, admin permissions and all current tests stay green (only the assertions these
    rules replace are updated).

## Tasks

| ID | Specs | Route | Commit |
| --- | --- | --- | --- |
| T1 | S1, S2, S3 (backend Banda) | worker | f3618d2 (Banda, PR #39) |
| T2 | S1, S3, S4 (front vdc_react) | worker | 504ee1a |

## Log

L1 (user, verbatim): «no tiene ningún sentido q para invitar a alguien te pida el grupo al que
pertenece. Porque puede ser ya una persona creada con grupo asignado previamente.»

L2 (user, decisión): «El registro pide la sección» — la invitación solo lleva correo; si la persona
ya existe por teléfono conserva su sección; si es nueva, el paso de registro pide la sección desde
el catálogo público de secciones activas.

L3 (evidence, 2026-12-21): hoy `InvitationRequest {inviteeMail, groupId}` exige grupo y
`TokenService.generateToken` lo usa para el token; en el registro
`AuthenticationService.signUp` solo usa `invitation.group` al crear una persona nueva (si hay
persona por teléfono la vincula y conserva su sección). `RegisterUserRequest` no tiene `groupId`.
`GET /groups` requiere sesión (solo `GET /played-instrument-types` y `/auth/**` están abiertos).

L4 (evidence, 2026-12-21): T1 entregado en Banda `f3618d2` (PR #39): `InvitationRequest.groupId` opcional, `InvitationResponse.groupId` nullable, `TokenService` con invitaciones sin grupo y reutilización de pendientes, `RegisterUserRequest.groupId` opcional con `chosenGroup` (persona existente conserva su sección; nueva usa la de la invitación o la del alta; 400 con detalle si falta/no existe/inactiva), `GET /groups` público; 20 tests nuevos, suite 493 verde. T2 entregado en vdc_react `504ee1a`: panel de invitar solo correo (`inviteAction` envía solo `inviteeMail`), registro con selector opcional de sección (catálogo público activo, `groupId` solo si se elige, error 400 de sección vuelve al paso persona con el detalle), contrato vendoreado y `schema.d.ts` sincronizados; `biome check` 163 archivos, `tsc --noEmit` limpio, `vitest` 39 archivos / 433 tests, claves 602/602.
