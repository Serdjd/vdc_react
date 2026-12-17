# Feature: header avatar menu, profile page and member invitations

Complete the signed-in user's band profile in the production database and add the two missing
dashboard surfaces: the header avatar menu with a profile page (adapted from the owner's capture
to the current shell) and the invitation flow on the Members page.

## Specs

S1. La cabecera muestra un botón circular de avatar que abre un menú con «Perfil» y «Cerrar
    sesión», en lugar del texto del usuario y el enlace «Cerrar sesión». Palabras del owner:
    «no veo un botón arriba a la izquierda que debería de ser el clásico circulito que le das y te
    salgan las opciones de cerrar sesión o acceder a tu perfil. En lugar de poner tu correo y el
    perfil de cerrar sesión».

S2. Página `/[lng]/dashboard/profile` adaptada a la captura del owner (avatar circular grande con
    la foto del miembro o sus iniciales, nombre completo, chip del instrumento principal con botón
    de editar y sección «Mis Estadísticas»). No se copia la barra inferior de la captura: se
    mantiene el shell actual (rail de escritorio y pills en el móvil).

S3. «Mis Estadísticas» muestra sólo ensayos con datos reales de `GET /members/me/profile`
    (`attendance`): una tarjeta con el porcentaje de asistencia, los ensayos asistidos sobre los
    convocados y la barra de progreso. Decisión del owner: «Solo ensayos».

S4. La página de Miembros tiene un botón «Invitar» junto a «Nuevo miembro», visible sólo para
    ADMIN y GROUP_LEADER, que abre un panel con email y sección y envía `POST /invite`. Al crearse
    la invitación, el panel muestra su enlace de registro `/[lng]/registry?token=<token>`.
    Decisión del owner: «En Miembros».

S5. La página pública de registro vive en `/[lng]/registry` (la misma ruta que enlaza el correo
    del backend, `/es/registry?token=`), lee `?token=` y prerrellena el código de invitación del
    formulario. `/[lng]/register` queda como redirección a `/[lng]/registry` conservando el token.

S6. El perfil muestra un chip por cada instrumento que toca el miembro, con el principal
    claramente marcado, y permite editar el conjunto completo (añadir y quitar instrumentos) y
    elegir el principal entre los seleccionados con `PUT /members/me/played-instruments`. Una
    persona que toca al menos un instrumento siempre tiene uno principal; el backend recibe el
    conjunto y aplica la regla del principal si no se nombra.

S7. El comportamiento existente del shell, Miembros y Registro no cambia fuera de lo pedido aquí.

## Tasks

| ID | Specs | Route | Commit |
| --- | --- | --- | --- |
| T1 | S4, S5 | inline | 16301f7 |
| T2 | S1, S2, S3, S6 | inline | c4cea19 |
| T3 | S5 (ruta `/registry`) | inline | 76c3126 |
| T4 | R1-001, R2-001..R2-003, R3-001..R3-003, R4-001, R4-002, avisos del verificador | worker | 57c1809 |
| T5 | avisos de la 2ª revisión (R1-001, R2-001..R2-004, R3-001, R4-001..R4-003) + lint en clon limpio | worker | c0c286e |
| T6 | S6 (backend) | worker | 119feda (repo Banda, PR #34) |
| T7 | S6 (perfil) | worker | |

## Log

L1 (user, verbatim): “veo que faltan varias cosas, no veo por ningún sitio donde está el botón para invitar a gente. Luego para acceder a tu perfil tampoco veo un botón arriba a la izquierda que debería de ser el clásico circulito que le das y te salgan las opciones de cerrar sesión o acceder a tu perfil. En lugar de poner tu correo y el perfil de cerrar sesión. Quiero que lo compruebes, pero primero, termina de crear mi perfil en la base de datos. Toco el clarinete y no tengo nada asignado. Mi teléfono, es [redactado].”

L2 (user, verificación y acceso): «implementa ambos, para el perfil, te paso un diseño que tendrás que adaptar al diseño actual» junto a la captura `Captura de pantalla 2026-12-16 a las 11.52.36.png` (avatar circular con foto sobre fondo papel, nombre «Sergio Doblado Muñoz», chip «Clarinet» con botón de editar, «Mis Estadísticas» con tarjetas Performances y Rehearsal con barra de progreso, barra inferior con calendario, nota y avatar activo). Acceso a datos elegido: «SSH al servidor (psql)»; después indicó el salto por SSH al host del stack y a su contenedor de base de datos (detalles internos redactados en L10).

L3 (user, decisiones): botón «Invitar» → «En Miembros»; estadísticas → «Solo ensayos».

L4 (evidence, 2026-12-16): la base de datos de producción del stack (detalles de acceso redactados en L10) tenía sólo el usuario 3 (cuenta del owner, ADMIN, `person_id` NULL) y todos los catálogos, personas, ítems e invitaciones vacíos. Se creó con una transacción: `played_instrument_type` «Clarinete», `group` «Maderas», `person` 1 («Sergio Doblado Muñoz», teléfono del owner [redactado], sección Maderas, instrumento principal Clarinete), `person_played_instrument_type` (1, Clarinete) y `user.person_id = 1` para el usuario 3. Verificado con un SELECT: usuario 3 → persona 1 → Maderas → Clarinete. No se pudo asignar clarinete físico: el inventario está vacío (0 ítems).

L5 (evidence, 2026-12-16): el documento OpenAPI de la API desplegada documenta `InvitationResponse {token, inviteeMail, groupId, createdBy, createdAt, expiresAt}` y `POST /invite` responde 201; el esquema vendoreado local de `InvitationResponse` no tiene `inviteeMail`/`groupId`. El correo de invitación del backend enlaza `${SPRING_APP_WEB_BASE}/es/registry?token=` (application.yml), ruta que en la web desplegada da 404 porque la ruta real es `/[lng]/register`; `/es/register` responde 200. El backend guarda el token y responde 201 aunque el correo falle (se envía en segundo plano).

L6 (evidence, 2026-12-16): T1 entregado en el commit `16301f7` (587 líneas autoradas, por encima del corte orientativo de ~400: el corte de la rebanada queda registrado aquí y el troceado de entrega se decide al publicar). Verificación: `biome check` limpio, `tsc --noEmit` limpio, 20 archivos / 189 tests en verde. El esquema vendoreado se actualizó con `inviteeMail` y `groupId` en `InvitationResponse` para alinearlo con la API desplegada, y `pnpm api:types` regeneró `schema.d.ts`.

L7 (user, verbatim): «o también puedes dejar tu ruta igual q la del back». Decisión: la ruta pública del registro pasa a `/[lng]/registry` para coincidir con el enlace del correo del backend (`application.yml`: `web.registry: "/es/registry?token="`), y `/[lng]/register` redirige a `/[lng]/registry` conservando el `?token=`. S5 queda reescrita para reflejarlo; el formulario de invitar y el enlace del login apuntan ya a `/[lng]/registry`.

L8 (evidence, 2026-12-16): T2 entregado en `c4cea19` (1.381 líneas añadidas en un solo commit: el worker delegado implementó S1, S2, S3 y S6 con tests en rojo observados antes de implementar; el corte de la rebanada supera el orientativo de ~400 y queda registrado aquí, el troceado de entrega se decide al publicar). T3 entregado en `76c3126` (ruta `/registry`, `/register` redirige, `proxy.ts` con `registry` como sección pública). Verificación final: `biome check` limpio (138 archivos), `tsc --noEmit` limpio, `vitest` 25 archivos / 215 tests en verde. Risk: item 2 (nueva ruta pública `/api/members/[id]/photo` que reenvía bytes autenticados del backend) y item 3 (se toca el helper compartido `src/lib/api/client.ts` con una función nueva, sin cambiar el comportamiento de `apiRequest`, con tests que lo fijan). No se pudo probar contra el backend real con sesión: no tenemos credenciales de la cuenta.

L9 (evidence, 2026-12-16): verificación independiente del rango `206dd66..71a1897`: S1-S7 PASS, sin defectos en el candidato; `biome check` (138 archivos), `tsc --noEmit` y `vitest` (25 archivos / 215 tests) en verde; paridad de `apiRequestBytes` con `apiRequest` probada con sondas (20 tests) y la ruta de foto comprobada en 400/401/403/404/502/200 con `Cache-Control: no-store`. Revisión nativa: cerrada y aprobada, autoridad consumida (`review-5a62c3b1a9b8914e`, lineage de 4 lentes). Pendientes informativos (no bloquean la entrega; trabajo posterior): fallback a iniciales cuando la foto falla (R3-001/R4-001), resetear el panel de invitar tras un éxito para poder invitar a otro (R3-002/R4-002), test de ruta de la foto proxy (R3-003; el verificador dejó sondas listas en /tmp, ya eliminadas), redactar teléfono/correo/host internos del Log (R1-001), extraer el pipeline común de peticiones autenticadas (R2-001), estrechar el modelo de asistencia (R2-002), actualizar S4 a la ruta `/registry` (R2-003), timeout y allowlist de `Content-Type` en la ruta de foto, y verificar contra el backend real con sesión (no se pudo: sin credenciales). El avatar queda a la derecha de la cabecera, donde estaba el bloque de usuario; L1 decía «arriba a la izquierda».

L10 (evidence, 2026-12-16): resolución de los hallazgos informativos de la revisión: R1-001 — redactados en este documento el teléfono y el correo del owner y los detalles internos de host, contenedor y acceso a la base de datos (los valores reales siguen en la base de datos y no se versionan); R2-003 — S4 actualizada a la ruta `/registry`; R2-002 — modelo de asistencia reducido a lo que el perfil pinta; R2-001 — pipeline de petición autenticada compartido entre `apiRequest` y `apiRequestBytes`; R3-001/R4-001 — el avatar cae a iniciales cuando la foto falla; R3-002/R4-002 — el panel de invitar se resetea al cerrarse y ofrece «Invitar a otra persona»; R3-003 — test de ruta de la foto proxy; avisos del verificador — timeout y allowlist `image/*` en la ruta de foto y `Accept: */*` para bytes. T4 entregado en `57c1809` (792 líneas añadidas / 206 borradas en un commit; corte registrado, igual que el de T2, por encima del orientativo de ~400). Verificación tras T4: `biome check` limpio (141 archivos), `tsc --noEmit` limpio, `vitest` 28 archivos / 266 tests en verde.

L11 (evidence, 2026-12-16): correcciones de la revisión en `57c1809`: avatar con fallback a iniciales (`Profile.tsx`), panel de invitar extraído con reset por desmontaje y botón «Invitar a otra persona» (`Members.tsx`, clave `dashboard.forms.invite.again` en es/en), pipeline único `perform` en `client.ts` con `Accept` por tipo de petición (`application/json` / `*/*`), ruta de foto con `timeoutMs: 5000` y allowlist `image/*`, modelo `ProfileAttendanceView` reducido a `year/convoked/attended`, y tests nuevos `route.test.ts`, `client.bytes.test.ts` y `proxy.test.ts`. Checks: lint 141 archivos, tsc sin errores, 28 archivos / 266 tests.

L12 (evidence, 2026-12-16): T5 entregado en `c0c286e`: valida el locale del redirect legado `/register` contra `languages` (R1-001), extrae `PrimaryInstrumentEditor` con su propio `useActionState` para que el error no sobreviva al cerrar (R2-001/R3-001), estado exclusivo `OpenPanel` con un único efecto de Escape que no cierra el panel de invitar mientras la acción está pendiente y aviso de recuperación `dashboard.forms.invite.offlineHint` (R2-002/R4-001/R4-002), helpers compartidos en `form-action.ts` (R2-003), `RegistryPage` y prefijo `[registry]` (R2-004), log de 5xx en la ruta de foto (R4-003) y exclusión `!.atl` en `biome.json` para que biome pase en clones limpios. Verificación: `biome check` limpio (142 archivos), `tsc --noEmit` limpio, `vitest` 28 archivos / 286 tests; paridad de claves i18n 531/531. Commit de 406 líneas añadidas / 123 borradas más el módulo nuevo `form-action.ts`: corte registrado.

L13 (user, verbatim): «se te ha olvidado en el perfil que una persona, tiene que tener un instrumento principal, pero puede tocar más de un instrumento.» Decisión del owner: añadir endpoint al backend (Banda) para que el propio músico edite su conjunto (en vez de solo ADMIN/GROUP_LEADER vía `PUT /people/{id}`). Se añadió `PUT /members/me/played-instruments` en Banda (`119feda`, PR #34: 7 tests nuevos, suite completa 439 en verde) y el perfil pasa a pintar todos los instrumentos con el principal marcado y un editor de conjunto (chips quitables, selector de añadir del catálogo activo, selector de principal solo entre los seleccionados, no se puede quitar el último, estado vacío para añadir el primero). T7 en vdc_react: `biome check` 142 archivos, `tsc --noEmit` limpio, `vitest` 28 archivos / 294 tests, claves i18n 544/544.
