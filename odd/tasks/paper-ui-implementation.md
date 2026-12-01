# Paper UI — implement the adopted design system

Implementation of `design/vdc-rework/` on the real app: one paper token family, shared primitives, mobile-first shell, and the 3-step signup, with full es-ES and en copy. Design source of truth: `design/system.md`, `design/vdc-rework/04-papel-homogeneo.html`, `05-registro-multipaso.html`, `06-locales-es-en.html`.

## Specs

**S1 — Un solo sistema visual entre login y dashboard.** El dueño: «tiene unos estilos el login y otros el dashboard». Login, registro y dashboard comparten paleta, campo, botón, foco y radios. Ningún hex escrito a mano en un componente.

**S2 — Mobile first siempre.** El dueño: «mobile first siempre». Toda vista usable a 375–390 px sin scroll horizontal, con la acción principal al alcance del pulgar y navegación etiquetada; el escritorio amplía la misma jerarquía en lugar de ser el caso base.

**S3 — Homogeneidad de superficie: nada oscuro en la navegación.** El dueño: «hay colores oscuros en la parte de navegación, todo tiene que ser homogeneo». Barra superior, navegación de secciones, rail y pestañas usan los mismos tokens de papel que el contenido.

**S4 — Estado activo: relleno verde, sin reborde lateral.** El dueño: «mantén toda la paleta de papel y elimina el reborde izquierdo de la navegación desktop del item seleccionado» y después «eliminaste el color verde». El ítem activo se marca con `background: var(--green)` y texto blanco, nunca con una barra lateral.

**S5 — Registro multipasos.** El dueño: «el registro tiene muchos campos y lo mejor es hacer un multipasos». Los 7 campos reales se reparten en 3 pasos: invitación (`invitationToken`) → quién eres (`username`, `surnames`, `phone`) → acceso y rol (`email`, `password`, `playedInstrumentTypeIds`). Progreso siempre visible («Paso N de 3»), una acción primaria por paso, error junto al campo, resumen editable de los pasos completados, y selección múltiple real para los instrumentos.

**S6 — Paridad completa es-ES / en.** El dueño: «los textos tendrán que ser full inglés y full español de españa». Español de España con tuteo (nunca voseo), inglés completo, las mismas pantallas y campos en ambos idiomas. Tabla de cadenas fijas: `design/vdc-rework/06-locales-es-en.html`.

**S7 — Paleta de papel.** El dueño: «mantén toda la paleta de papel». `paper #f7f5f0`, `card #ffffff`, `line #e2dccf` / `#cfc7b6`, `ink #1c1a16`, `ink-2 #5f594c`, `green #1f4a3d`, `green-soft #e7ede9`, `ochre #8a5a1f` / `#b5732a`, `ok #2f7d50`, `danger #a83a2f`. Contraste AA en todo par declarado.

**S9 — Una sola fuente de i18n.** El dueño: «tienen que ir todas las i18n en locales o en libs, no en ambas, según la documentación en locales es más correcto». La copy vive solo en `public/locales/{es,en}/i18n.json`, con `dashboard` como clave anidada; `src/lib/i18n/resources/` deja de existir y `setting.ts` no fusiona nada. Los call sites no cambian: siguen usando `t("dashboard.…")` con `defaultNS = "auth"`.

**S8 — Un campo, un botón, un estado.** El dueño: «es todo poco intuitivo». `FIELD_CLASS` deja de estar copiado en cinco archivos y pasa a un primitivo; el botón de envío y el banner de error también.

## Tasks

| ID | Spec | Route | Task | Commit |
| --- | --- | --- | --- | --- |
| T1 | S1 S7 | inline | Tokens de papel en `src/app/globals.css`: paleta, `body`, radios, familias tipográficas, alias heredados para no romper clases existentes | corte 1 · feat/paper-tokens |
| T2 | S8 | worker | Primitivos compartidos en `src/component/ui/`: `Field`, `TextInput`, `Button`, `Tag`, `Card`, `ErrorBanner`, `SearchField`; elimina las 5 copias de `FIELD_CLASS` y `SubmitButton` | corte 2 · refactor/ui-primitives |
| T3 | S2 S3 S4 | worker | Shell y navegación: `DashboardShell` + `Sidebar` en papel, secciones etiquetadas, rail de 248 px, pills en mobile, fin del `md:pl-64` | corte 3 · feat/paper-shell |
| T4 | S1 S2 S5 | worker | Login sobre el sistema (sin hex, responsive) y registro multipasos en `/[lng]/register` | corte 5 · feat/paper-auth-register |
| T5 | S2 S5 S8 | worker | Vistas mobile-first: overview, inventario, ítem | corte 4a · feat/paper-views |
| T5b | S2 S8 | worker | Vistas mobile-first: miembros, miembro, ajustes | corte 4b · feat/paper-views |
| T6 | S6 | worker | i18n: voseo fuera de `src/lib/i18n/resources/es/dashboard.json`, claves del registro, sin copy hardcodeado (`public/locales/**` sigue bloqueado por la política hasta reiniciar) | corte 5 · feat/paper-auth-register |
| T5c | S7 | inline | Retiro de los alias heredados (`primary`, `muted`, `blue`, `yellow`): las clases nombran los tokens de papel | corte 6 · refactor/retire-legacy-aliases |
| T7 | S1–S8 | inline | `tsc --noEmit`, `lint`, `build` en cada corte y sobre HEAD; greps de aceptación | verificado |
| T8 | S6 S9 | worker | Unificar la i18n en `public/locales`: mover `dashboard.*` de `src/lib/i18n/resources/{es,en}/dashboard.json` a `public/locales/{es,en}/i18n.json`, borrar `resources/` y simplificar `setting.ts` | este corte |

## Decisions still open

- ~~Ruta del registro~~ **resuelto (L16)**: ruta propia `/[lng]/register`; `/login` queda solo para iniciar sesión y el proxy deja pasar `/register` sin sesión.
- **Modo oscuro**: la dirección de papel no tiene variante oscura; el bloque `prefers-color-scheme` de `globals.css` se retira (S7).

## Log

- **L1** (verbatim, pedido original): «la web tendrá que tener un sinergia a nivel de ux/ui tanto mobile como»
- **L2** (verbatim): «mobile first siempre, pero ahora mismo es todo poco intuitivo y muy feo, a nivel de colores también. Por ejemplo, tiene unos estilos el login y otros el dashboard, propón un rework visual y de ux para la web»
- **L3** (verbatim): «mantén toda la paleta de papel y elimina el reborde izquierdo de la navegación desktop del item seleccionado»
- **L4** (verbatim): «hay colores oscuros en la parte de navegación, todo tiene que ser homogeneo, además, eliminaste el color verde»
- **L5** (verbatim): «ahora bien, el registro tiene muchos campos y lo mejor es hacer un multipasos. Añadeló al diseño»
- **L6** (verbatim): «me parece perfecto, falta solo que los textos tendrán que ser full inglés y full español de españa»
- **L7** (verbatim): «ahora borra todo lo que no se va a usar del diseño»
- **L8** (verbatim): «dejaló todo en una pr» → PR #17, mergeada en `master` (`4c1c765`).
- **L9** (verbatim): «añade lo que faltó por subir» → commits `ff3576e` (índice de skills) y `4da796c` (reporte del relay).
- **L10** (verbatim): «cambia a la rama master, traeté los cambios del cloud y ponte con la implementación de la nueva interfaz» → autoriza la implementación; rama `feat/paper-ui` desde `master` en `4c1c765`.

- **L11** (decisión de implementación, T1): el borde de campo del tablero (`#cfc7b6`) mide 1.7:1 sobre una tarjeta y no cumple WCAG 1.4.11 para identificar un control. Se agregó `--color-border-strong: #97896f` (3.43:1 sobre la tarjeta, 3.15:1 sobre el canvas) para el límite de los campos; `--color-border` queda para separadores. Desvío declarado respecto del artboard, a favor de accesibilidad.
- **L12** (decisión de implementación, T3): en mobile la navegación es la fila de pills etiquetadas bajo el header; **no** se implementó la tab bar inferior del tablero, porque duplicaría las mismas cuatro secciones en la misma pantalla. El rail de 248 px lleva los destinos; los conteos por sección y el footer de usuario quedan pendientes: necesitan datos del backend y claves nuevas de i18n.
- **L13** (estado, corte de trabajo): T1 corte 1 · feat/paper-tokens (102 líneas), T2 corte 2 · refactor/ui-primitives (696/583 en 11 archivos), T3 corte 3 · feat/paper-shell. Acumulado 1.591 líneas autoradas en 3 commits, por encima del presupuesto orientativo de 400: la forma de entrega se decide al publicar (PR encadenada por corte, no una sola).
- **L14** (deuda detectada): `pnpm-lock.yaml` apareció modificado (+232 líneas, agrega `openapi-typescript` que `package.json` ya declaraba). No se commiteó: queda en el árbol de trabajo para decisión del dueño.
- **L15** (pendiente de i18n): `dashboard.nav.open` y `dashboard.nav.close` quedaron sin uso tras eliminar el drawer; se retiran en T6.

- **L16** (decisión del dueño, T4): el registro va a ruta propia `/[lng]/register`; la pestaña desaparece de `/login`. `src/proxy.ts` debe dejar pasar `/register` sin sesión y mantener la regla de mandar al dashboard a quien ya tiene sesión.
- **L17** (estado, T5): slices corte 4a · feat/paper-views (overview, inventario, ítem) y corte 4b · feat/paper-views (miembros, miembro, ajustes). Sin `min-w-[...]` ni `overflow-x-auto` en ninguna vista; lint, `tsc --noEmit` y `build` verificados por el padre antes de cada commit. Acumulado: 2.330 líneas en 5 commits.
- **L18** (bloqueo vigente): `public/locales/{es,en}/i18n.json` sigue inaccesible: el parche del guard necesita reiniciar Gentle Shell. Mientras tanto, la copy nueva del registro va a `src/lib/i18n/resources/{es,en}/dashboard.json` bajo `dashboard.register.*`, que ya es la ruta documentada para copy del dashboard.
- **L19** (deuda visual declarada): el slice A dejó los chips de filtro a 36 px (alto del diseño) en vez de 44 px; cumple WCAG 2.5.8 pero queda por debajo del ideal táctil. Pendiente de decisión de diseño.

- **L20** (cierre de implementación): 7 commits repartidos en 6 cortes encadenados, 2.430/1.323 sobre 29 archivos. Verificado sobre HEAD corte 6 · refactor/retire-legacy-aliases: `biome check` 87 archivos limpio, `tsc --noEmit` exit 0, `next build` ✓ con `/es|/en/login` (SSG), `/es|/en/register` (dinámica) y las seis rutas del dashboard. Greps de aceptación: cero `min-w-[...]`, cero hex en componentes, cero voseo, cero copy hardcodeada, cero clases con alias retirados.
- **L21** (riesgos abiertos, sin verificación de runtime): (a) los tipos de instrumento del registro se leen sin sesión (`authenticated: false`); si el backend los exige, el paso 3 muestra el estado vacío y el alta sigue funcionando sin instrumentos; (b) el mapeo del error de invitación es heurístico (`invalidCredentials` → paso 1, `duplicateAccount` sólo si el detalle matchea /invit/i); (c) ningún chequeo visual en navegador a 375/768/1280: la evidencia mobile-first es estructural; (d) `pnpm-lock.yaml` sigue modificado en el árbol, sin commitear.
- **L22** (forma de entrega): pendiente de publicación. Con 3.753 líneas en 7 cortes, la forma recomendada es una PR encadenada por corte (tokens → primitivos → shell → vistas → auth → limpieza), no una sola PR.

- **L23** (pedido del dueño, tras publicar la cadena): «tienen que ir todas las i18n en locales o en libs, no en ambas, según la documentación en locales es más correcto» → T8, con `public/locales` como única fuente. **Bloqueado**: esta sesión no puede leer ni escribir `public/locales/{es,en}/i18n.json` porque el parche del guard vive en disco pero la extensión en ejecución tiene cacheado el módulo anterior. El dueño eligió **reiniciar Gentle Shell** para destrabarlo, así que la migración arranca en la sesión siguiente.
- **L24** (plan exacto de T8, para la próxima sesión): (1) confirmar acceso leyendo `public/locales/es/i18n.json`; si sigue bloqueado, no continuar y reportarlo. (2) Leer los dos `i18n.json` y los dos `resources/*/dashboard.json` (315 líneas cada uno, 21 secciones). (3) Escribir en cada `i18n.json` una clave `dashboard` con el objeto completo del `dashboard.json` de su idioma. (4) Borrar `src/lib/i18n/resources/`. (5) `setting.ts`: `auth: esAuth` / `auth: enAuth`, sin spread ni import de resources. (6) Verificar `corepack pnpm exec tsc --noEmit`, `corepack pnpm lint`, `corepack pnpm build`, y que cada clave `dashboard.*` usada en `src` exista en los dos idiomas. (7) Commit en la rama `refactor/i18n-single-source` (creada desde `refactor/retire-legacy-aliases`) y PR #24 con base en esa rama.

- **L25** (T8 ejecutado): `public/locales/{es,en}/i18n.json` son la única fuente. Cada uno lleva `dashboard` anidado con sus 21 secciones y 241 hojas, movidas verbatim salvo una corrección de copy declarada (`dashboard.forms.member.groupUnknown`: «elegí» → «elige»). Se borró `src/lib/i18n/resources/` y `setting.ts` quedó en `auth: esAuth` / `auth: enAuth`. Además se cerró el voseo que quedaba en `i18n.json` (`Ingresá`, `Probá`, `tocás`, `Completá`) y se normalizó a sentence case `Iniciar sesión`, `Crear cuenta`, `Cerrando sesión`, con puntos suspensivos en los estados pendientes, según la tabla de cadenas de `design/vdc-rework/06-locales-es-en.html`. Declarado además: cuatro cadenas en inglés salieron del «movimiento verbatim» — `login.button.wait` «Signing in…», `registry.button.wait` «Creating account…», `logout.wait` «Signing out…» y `registry.playedInstrumentTypesHint` «You can pick more than one.» (la anterior describía un campo de ids separados por comas que el multipasos reemplazó por checkboxes). Después del primer verificador se alinearon cinco cadenas más con la tabla congelada: `login.email` «Email address», `login.button.text` «Sign in», `registry.username` «First name», `registry.phone` «Phone number», `registry.button.text` «Create account»; y `AGENTS.md` se actualizó para nombrar la fuente única y los tokens de papel. Verificado por el padre: JSON válido, `dashboard` es y en idénticos a los recursos borrados salvo esa única cadena, 208 claves `dashboard.*` referenciadas en `src` presentes en ambos idiomas, `tsc` 0, `lint` 85 archivos limpio, `build` ✓.

- **L26** (defecto encontrado por el verificador, corregido en este corte): al retirar los alias en el corte 6 se fue también `--color-danger`, pero `src/component/ui/{field,tag,button,error-banner}.tsx` usan `text-danger`, `border-danger/30`, `border-danger/40` y `bg-danger/10`. Los mensajes de error se pintaban sin color. Restituido como token de primera clase (`--color-danger: #a83a2f`) en `globals.css`; el CSS emitido ahora contiene `.text-danger{color:var(--color-danger)}` y la regla resuelve a `#a83a2f`. Queda declarado que el corte 6 (`refactor/retire-legacy-aliases`) por sí solo deja ese token indefinido hasta que aterrice este corte; no se reescribió la cadena porque el push forzado está bloqueado por la guarda local.
- **L27** (decidido por el dueño: «Miembros mejor que músicos»): la tabla congelada de `design/vdc-rework/06-locales-es-en.html` dice «Músicos» para la sección y el archivo es dice «Miembros» (`dashboard.nav.members`). Se mantiene «Miembros» en la interfaz y la tabla congelada del tablero 06 se alineó a esa palabra.

- **L28** (prueba en navegador, primera vez que se ejecuta): servidor real en `pnpm start -p 3111`, capturas con el Chromium de Playwright (`chrome-headless-shell` **no** `Google Chrome for Testing`: el segundo ignora `--window-size` y mide 500 px de viewport, lo que produce capturas falsamente cortadas). A 390, 768 y 1280 el login y el paso 1 del registro renderizan con la paleta de papel, copy en es-ES y el foco/estado correctos. Defecto encontrado y corregido: en el campo de contraseña el `TextInput` no tenía ancho, así que dentro de la fila con el botón «Mostrar» se encogía a su ancho intrínseco y el botón quedaba fuera del borde; se agregó `w-full` al control. **No verificable sin backend**: las seis rutas del dashboard (el proxy manda a `/login` sin cookie de refresco) y el paso 3 del registro (necesita los tipos de instrumento del backend).

- **L29** (vocabulario aplicado a toda la interfaz, commit `a2a41b7`): el dueño extendió la decisión «Miembros mejor que músicos» más allá de la sección. Cuatro cadenas pasaron a «Miembro/Miembros» en español y a "member(s)" en inglés, para que los dos idiomas nombren igual el mismo concepto: `dashboard.columns.musician` (MIEMBRO), `dashboard.membersPage.columns.name` (MIEMBRO), `dashboard.inventory.search` («Buscar por nombre, código o miembro…»), `dashboard.membersPage.subtitle` («Los miembros de la banda y lo que tienen asignado hoy.»). Verificado: cero restos de «úsic»/«usician» en los **valores** de los dos archivos (case-insensitive — el primer chequeo falló por distinguir mayúsculas: «MÚSICO» sobrevivía); el identificador de clave `dashboard.columns.musician` se conserva a propósito porque lo consumen `Overview.tsx` y el modelo de vista. `lint` y `tsc` en verde, `build` ✓.
- **L30** (maquetación del dashboard verificada sin backend): el proxy solo comprueba que exista la cookie de refresco (`src/proxy.ts:31`), así que con una cookie ficticia vía CDP se capturaron `/es/dashboard` a 1280, `/es/dashboard/inventory` a 390 y `/es/dashboard/settings` a 1280. Confirmado a ojo: pills de sección en mobile con el activo en verde relleno, rail de 248 px en desktop con «Resumen» activo, cabecera con «Cerrar sesión», tarjetas y listas en papel, y estados honestos de backend ausente («No pudimos cargar el inventario ahora.», «Los datos del inventario no están disponibles ahora.»). **Observación pendiente, no cambiada**: el botón «Nuevo ítem» del inventario se ve como acción secundaria (`bg-green/10 text-green`) cuando el tablero pide acción primaria sólida; decidir si pasa a `solid` en el siguiente corte.
- **L31** (pruebas que quedan para más adelante, por decisión del dueño): login real contra el backend, paso 3 del registro (tipos de instrumento), datos reales del dashboard y guardado de los formularios. Requieren `BACKEND_URL` en `localhost:8080` y credenciales válidas.

- **L32** (defecto de entorno encontrado por el verificador, corregido): el `.mjs` generado de la instalación activa de gentle-pi
  (`~/.nvm/.../node_modules/gentle-pi/runtime/sensitive-paths.mjs`) quedó con una anotación TypeScript en la firma
  (`matchesSensitivePathPattern(normalized) : boolean`) al aplicar el parche del guard, así que `GENTLE_PI_VERIFIER_PREPARER` abortaba con
  `SyntaxError: Unexpected token ':'` y todo verificador caía al camino degradado. Corregido: `node --check` pasa y
  `build-runtime-modules.mjs --check` sigue en 0. `build-runtime-modules --check` **no** detecta este error, porque compara el fuente con
  tipos ya recortados; hay que validar el `.mjs` con `node --check`.
