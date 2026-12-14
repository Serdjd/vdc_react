# Ensayos y asistencia

Feature document for Bloque 1 of the backend-contract sync: the band's rehearsals, their convocation and the attendance sheet. Design comes first (`design/rehearsals/`), then the screens on top of the new rehearsal contract.

## Specs

- **S1** — El diseño va antes que el código: tableros HTML autocontenidos en `design/rehearsals/`, abiertos en el canvas con la herramienta `gentle_design` antes de escribir pantallas.
- **S2** — `design/system.md` y `design/system.html` se sincronizan contra `src/app/globals.css:11-40` antes de diseñar, porque documentaban una paleta oscura ya eliminada. Decisión del owner: «Sincronizar el sistema primero».
- **S3** — El diseño asume que el backend expondrá un read de detalle del ensayo (`GET /rehearsals/{id}` con músicos y asistencia). Decisión del owner: «Diseñar el detalle completo y pedirle el read al back». Hoy el contrato solo ofrece `create` (respuesta completa), `list` (vista por persona) y `listPersons` (solo `{id, name}`), así que la asistencia ya tomada no es legible.
- **S4** — Toda copia nueva entra en `public/locales/{en,es}/i18n.json` bajo `dashboard.*`, con las dos lenguas completas y español de España en tuteo. Nada de cadenas en componentes.
- **S5** — La lista de ensayos muestra dos señales distintas y juntas: el estado del ensayo (`SCHEDULED`/`IN_PROGRESS`/`FINALIZED`/`CANCELLED`) y la asistencia de quien mira (`INVITED`/`CONFIRMED`/`DENIED`/`ATTENDED`/`MISSES`).
- **S6** — El detalle ofrece la hoja de asistencia de todo el ensayo y la guarda en una sola operación (`takeAttendance`, `AttendanceMarkRequestDto[]`).
- **S7** — La convocatoria es por persona a través de `addPersons`/`removePersons`, sobre un ensayo que se crea por grupos (`groupIds`).
- **S8** — Cada músico puede responder su propia convocatoria (`respond`, `PUT /rehearsals/{id}/response`), y esa acción no toca la marca de los demás.
- **S9** — El alta de ensayo toma título, comentario, fecha, duración y ubicación (`PGpoint`), validados en el cliente antes de viajar.
- **S10** — Un ensayo se puede eliminar (`DELETE /rehearsals/{id}`) con confirmación explícita y sin borrar historial de asistencia que no dependa del ensayo.
- **S11** — «Lo primero, es diseñar todas las pantallas que vayas a crear. Incluidos los formularios y modales.» El diseño cubre la agenda, el detalle, el alta, la edición, el borrado, la convocatoria a mano, la respuesta del músico, los estados vacíos y el móvil antes de escribir una sola pantalla de código.
- **S12** — «la idea, es que se renderize un botón con el nombre de la ubicación y que hal pulsarlo, te habra el gps. Y si no es muy costoso que se renderize el mapa con la ubicación.» La ficha muestra un **botón con el nombre** de la ubicación que abre la app de mapas del dispositivo; decisión del owner sobre el mapa: **«Solo botón + GPS, sin mapa»**, así que el contrato solo tiene que devolver nombre y coordenadas y no hay proveedor de tiles ni API key.
- **S13** — «la parte de la lista antes de registrar, tiene que permitirte solo marcar si vino, o no vino. Y falta el poder ver una preview de quien va a venir, que será igual que la de asistencia registrada, que podrá verla todo el mundo.» El líder marca **dos estados**, no cinco: la respuesta del músico (`Convocado`/`Confirmado`/`No va`) es de solo lectura y se lee como etiqueta; y existe una **preview de quién va a venir** —antes del ensayo, con la misma lista de la asistencia registrada— visible para cualquiera, no solo para el líder.
- **S14** — «si, pidelé seperar respuesta y asistencia. Para tener un control de lo que dijo que iba a hacer y lo que terminó haciendo.» El contrato tiene que llevar **dos campos**: la respuesta del músico y la marca del líder. La vista de asistencia registrada muestra las dos cosas por persona.

## Tasks

| ID | Tarea | Specs | Ruta | Commit |
| --- | --- | --- | --- | --- |
| T1 | Tres direcciones de diseño en `design/rehearsals/` + `design.json` | S1-S3 | writer | 2b1151a |
| T1b | Pantallas de soporte: alta, edición con control de estado, borrado, convocatoria, respuesta del músico, vacíos y hoja móvil del líder | S1-S3, S11-S12 | writer | 2b1151a |
| T0b | Capa de API de ensayos contra la 1.1.0: 7 operationIds renombrados, 6 operaciones nuevas, `locationId` en vez de `PGpoint`, `date`/`duration` como string, catálogo `rehearsal-locations` | S3, S5-S10 | writer | 0e79ab1 + afc2888 |
| T2 | Copia nueva en `en`/`es` para agenda, detalle, asistencia y errores | S4 | writer | 85adb16 |
| T3 | Capa de datos: lecturas de ensayos y server actions de alta, convocatoria, asistencia, respuesta y borrado | S5-S10 | writer | afc2888 |
| T4 | Pantalla de agenda + detalle con hoja de asistencia | S5-S7 | writer | 96570b2 |
| T5 | Tests de los estados de la hoja y de las acciones | S5-S10 | writer | afc2888 + 96570b2 |
| T6 | Verificación: `tsc`, `lint`, `test`, `build`, y contraste/AA de las pantallas nuevas | S1-S10 | parent | 2b1151a |

## QA

**Estado: ejecutada contra el back 1.3.0 el 2026-12-10 — 48 de 49 casos; solo `H2` queda, y necesita un iPhone real.** Esta sección se escribe antes de probar para que nadie improvise, y se completa caso por caso. El código está verificado estáticamente (`tsc`, `lint`, 156 tests con dobles, `next build`, y las cuatro rutas arrancan y redirigen al login), pero **ninguna lectura ni escritura se ejecutó todavía contra el back real**.

### Antes de empezar (bloqueantes)

1. **Back arriba** en `BACKEND_URL` (por defecto `http://localhost:8080`). Sin él no hay QA: todas las pantallas degradan a su estado de error.
2. **Reconstruir el front si cambió `BACKEND_URL`**: `next.config.ts` la inlinea en el build. Un contenedor con la variable cambiada sigue hablando con la URL vieja y en silencio.
3. Probar al menos una pasada contra el build de producción: `corepack pnpm build && corepack pnpm start` (puerto 3030, no 3000).
4. **Cinco cuentas**: administrador, líder del grupo convocado, líder de otro grupo, músico convocado, músico no convocado. Sin las cinco no se puede aprobar nada de permisos.
5. Un ensayo en cada estado, incluido **finalizado sin marcas**: es el caso que distingue las caras del panel y el que más fácil se rompe.

### Datos que hay que dejar preparados
| ID | Dato | Para qué |
| --- | --- | --- |
| Q1 | Ensayo futuro programado, convocando 2 grupos | preview y permisos |
| Q2 | Ensayo en curso (`IN_PROGRESS`) con marcas parciales | cara `live` |
| Q3 | Ensayo finalizado **sin** ninguna marca | cara `after` y marcador «sin cerrar» del mes |
| Q4 | Ensayo finalizado **con** marcas | cara `done` y la línea de lo que respondió cada uno |
| Q5 | Ensayo cancelado | preview con estado cancelado |
| Q6 | Una sede del catálogo **con** punto y otra **sin** punto | botón de mapas y texto plano |
| Q7 | Un grupo sin miembros activos | aviso de convocatoria vacía |
| Q8 | Dos sesiones de líder abiertas sobre el mismo ensayo | conflicto de planilla |

### Restricciones del back que condicionan los datos

Siete cosas del backend que cambian cómo se prepara cada caso. Salen de su propia entrega (`Banda #26`), no de una suposición.

1. **Migraciones `V6`–`V8` ya aplicadas, sin vuelta atrás limpia.** `V6` creó `rehearsal_location` y `ensayo.location_id`; `V7` renombró `person_ensayo.attendance` a `attendance_legacy` y agregó `response`/`attendance` NOT NULL con default; `V8` sacó el default de la legacy. Sembrar por SQL exige `CAST(? AS public.member_response)` y `CAST(? AS public.attendance_mark)`; las columnas viejas quedaron opcionales y sin mapear.
2. **Las marcas anteriores a la migración leen `response=INVITED`.** La columna vieja borraba la respuesta al marcar, así que la data histórica **no sirve** para el caso «confirmó y vino»: hay que crearlo —`respond` → `CONFIRMED`, después `takeAttendance` → `ATTENDED`—.
3. **Editar un ensayo borra filas.** `PUT /rehearsals/{id}` deja la convocatoria en la unión exacta de los `groupIds`: quien sale pierde su fila y su marca. Si un caso necesita una marca que sobreviva, no se edita ese ensayo después.
4. **Un ensayo cancelado sigue ocupando el horario.** El solapamiento es por fecha y duración y no excluye `CANCELLED`: «cancelo y reprogramo en el mismo horario» **no se puede probar**, el alta responde 400.
5. **`rehearsal_location.name` es único**, sin distinguir mayúsculas en el servicio: dos sedes de prueba necesitan nombres distintos de verdad.
6. **`takeAttendance` no crea filas.** Marcar a alguien no convocado da 400; hay que convocarlo antes.
7. **`GET /rehearsals` devuelve todos los ensayos a un organizador**, sin filtro de fecha del servidor: el recorte del mes es nuestro, y es exactamente lo que B2 comprueba.

### Cuentas: cómo se consiguen de verdad

| Rol | Cómo se crea |
| --- | --- |
| `MUSICIAN` | `POST /auth/signup` con `invitationToken`; linkea la `Persona` por `phone`, y sin coincidencia no hay link |
| `GROUP_LEADER` | No se registra: se nombra con `PUT /groups/{id}/leader`, que degrada al líder anterior |
| `ADMIN` | No hay endpoint: viene del seed de la base |

Consecuencia para A3 y A4: los dos líderes tienen que ser de **secciones distintas**, y es el segundo grupo del ensayo de prueba el que separa «puede marcar» de «solo lee».

### Casos

**A · Acceso y permisos**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| A1 | Sin sesión, abrir `/es/dashboard/rehearsals` | Redirige a `/es/login` (ya observado en runtime) |
| A2 | ADMIN abre la agenda | Ve **todos** los ensayos del mes, también los que no lo convocan |
| A3 | Líder del grupo convocado abre Q1 | Ve la hoja con los dos botones de marca |
| A4 | Líder de otro grupo abre Q1 | Ve la hoja completa **sin** botones y con el aviso «Solo el líder marca la asistencia» |
| A5 | Músico abre Q1 | Agenda con sus ensayos; hoja en solo lectura; su tarjeta de respuesta funciona |

**B · Agenda**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| B1 | Mes con Q1–Q5 | Chips con hora y título; hoy marcado; el ocre «sin cerrar» aparece **solo** en Q3 |
| B2 | Navegar mes anterior y siguiente | Cambia la URL y los datos, sin errores de consola |
| B3 | Día sin ensayos y mes sin ensayos | Cada vacío con su acción, y la acción lleva a un destino que existe |
| B4 | Seleccionar otro día y otro ensayo | Cambia el panel derecho sin recargar la página entera |
| B5 | Ensayo de un mes anterior | No aparece en el mes actual ni rompe los contadores |

**C · Hoja, las cuatro caras**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| C1 | Q1 | `preview`: respuestas de cada persona, sin botones de marca, guardado ausente |
| C2 | Q2 | `live`: progreso de marcados y dos botones por fila |
| C3 | Q3 | `after`: propuesta ya puesta, aviso de «sin registrar» y de la propuesta |
| C4 | Q4 | `done`: la marca, lo que había respondido, el recuento de confirmaciones incumplidas y «Corregir asistencia» |
| C5 | Q5 | `preview` con estado cancelado, sin botones |
| C6 | Cualquier cara | La etiqueta de respuesta **nunca** es editable desde la hoja |

**D · Asistencia**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| D1 | Marcar Asistió y Faltó, guardar, recargar | Las marcas persisten en el servidor |
| D2 | Desmarcar una fila y guardar | Vuelve a `PENDING`; no queda marcada |
| D3 | Q8: guardar en la segunda pestaña | Aviso `attendanceChanged`, planilla refrescada con las marcas de la primera, y **nada revertido** |
| D4 | Guardar en `done` sin tocar nada | Ninguna marca cambia ni se reinicia |

**E · Convocatoria**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| E1 | Quitar una persona y añadir otra | El delta dice `1 alta · 1 baja` y se aplica exactamente eso |
| E2 | Abrir la hoja sin cambios | «Aplicar cambios» está deshabilitado |
| E3 | Añadir a mano y después editar el ensayo | La persona se cae (la convocatoria es la unión de los grupos) y el aviso lo dice **antes** de guardar |
| E4 | Buscar sin coincidencias | Se muestra el vacío de la búsqueda con su acción |

**F · Alta y edición**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| F1 | Fecha pasada, sin sede, sin grupos, duración `00:00` | Cada rechazo bajo su campo, con `aria-invalid`, y sin enviar |
| F2 | Alta válida | Navega a la hoja del ensayo creado |
| F3 | Edición de Q4 | Prellena todos los campos y avisa que ya hay asistencia registrada |
| F4 | Bloque de estado en cada estado | Solo las transiciones permitidas: `SCHEDULED`→iniciar/cancelar, `IN_PROGRESS`→cerrar/cancelar, `FINALIZED`→reabrir, `CANCELLED`→reabrir |
| F5 | Cambiar el estado | El panel refleja el nuevo estado sin recargar a mano |

**G · Borrado**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| G1 | Abrir la confirmación | Muestra título, fecha, hora y los contadores de convocados y marcados |
| G2 | Confirmar | Elimina y vuelve a la agenda, con el ensayo ausente |
| G3 | Cancelar | No pasa nada |

**H · Ubicación**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| H1 | Q6 con punto, en Android | Abre la app de mapas en el punto |
| H2 | Q6 con punto, en **iPhone** | Abre Google Maps o el navegador; **nunca** un botón que no hace nada |
| H3 | Q6 sin punto | El nombre se lee como texto, sin botón |
| H4 | Cualquiera con punto | Las coordenadas son `latitud,longitud`; comparar con lo que abre el mapa (una inversión manda el pin al mar) |

**I · Hora y zona**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| I1 | Crear a las 20:00 de Madrid en invierno | Se lee 20:00 en la agenda y en la hoja; guardado como `19:00Z` |
| I2 | Lo mismo en horario de verano | Se lee 20:00; guardado como `18:00Z` |
| I3 | Duración de 90 minutos | Se lee `01:30` y `01:30 h` |

**J · Copia y navegación**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| J1 | Toda la feature en `es` y en `en` | Ninguna clave en crudo y ninguna cadena incrustada |
| J2 | Riel de escritorio y píldoras del móvil | «Ensayos» aparece y se marca activa en la agenda y en el detalle |
| J3 | Español | Tuteo de España; sin voseo y sin inglés mezclado |

**K · Responsive y accesibilidad**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| K1 | 375 px | Semana, tarjetas del día y la hoja en su propia pantalla |
| K2 | 768 y 1024 px | Mes a ancho completo, **sin** panel derecho (aparece desde `xl`) |
| K3 | 1440 px | Mes y panel de 440 sin scroll horizontal |
| K4 | Teclado | Se llega a la hoja y se marca sin ratón; foco visible; el diálogo de borrado cierra con Escape y devuelve el foco |

**L · Errores**
| ID | Caso | Se acepta si |
| --- | --- | --- |
| L1 | Back caído | Banner «No pudimos cargar los ensayos ahora», sin pantalla en blanco ni error crudo |
| L2 | Músico intenta guardar asistencia por API | 403 del back, banner traducido, nada escrito |
| L3 | 400 del back (horario ocupado, transición inválida) | Se muestra el `detail` del back bajo el mensaje traducido |

### Protocolo de defectos

- **Defecto del front**: se anota el caso, se reproduce, se corrige con su test, y se vuelve a ejecutar **ese** caso. Un caso no se cierra por corrección de otro.
- **Defecto del back**: no se parchea en el front y no se disimula en la UI. Se reporta a la sesión del back (autorización del owner, L35) con: verbo y endpoint, request exacto, respuesta exacta con su `status` y `body`, fecha y hora, la línea del contrato 1.3.0 que incumple, y qué se esperaba en su lugar.
- **Un caso solo se cierra como aceptado con evidencia**: la captura o el texto de la respuesta. «Se ve bien» no es evidencia.

### Resultado

Los resultados se registran como entradas nuevas del `Log` con la fecha, agrupadas por bloque. Cuando los doce bloques estén cerrados, la feature se puede llamar verificada; hasta entonces está **lista para QA**.

## Log

- **L1** — «prosigue con el bloque 1, pero primero haz el diseño» (autorización: diseño primero, implementación después).
- **L2** — Decisión del owner sobre el sistema de diseño: «Sincronizar el sistema primero (recomendado)».
- **L3** — Decisión del owner sobre el read faltante: «Diseñar el detalle completo y pedirle el read al back».
- **L4** — `design/system.md` + `design/system.html` reescritos contra `src/app/globals.css` (paleta de papel, radios 9/10px, reglas de componente con su archivo de origen). La paleta oscura anterior era de un producto previo y se eliminó.
- **L5** — `design/rehearsals/01-agenda-y-hoja.html` escrito: agenda cronológica + detalle con segmentado de asistencia por fila.
- **L6** — `design/rehearsals/02-hoja-viva.html` (hoja del día, nómina en tarjetas de tres botones) y `03-calendario-mensual.html` (rejilla del mes + tira del día seleccionado) más `design/rehearsals/design.json` con las tres direcciones. Autocontenidas, solo tokens del sistema, sin URLs ni imágenes externas; `01` quedó intacto y el manifiesto apunta a este documento en `feature`.
- **L7** — Las alturas del manifiesto son estimaciones: no hay navegador headless en el repo para medirlas. Se corrigen cuando se abran en el canvas.
- **L8** — Pendiente de decisión del owner: qué dirección se implementa. Las tres quedan como alternativas hasta que se elija una; el `Log` nombra la elegida al abrir el handoff.
- **L9** — Feedback del owner: «me gusta la vista del calendario mensual, pero hay que darle una vuelta al apartado de marcar la asistencia y de pasar lista una vez el ensayo haya finalizado». Se conserva la rejilla del mes y se agrega `04-calendario-y-lista.html`: el mes a la izquierda y la hoja como panel derecho con la nómina completa, en tres modos que **deriva el estado del ensayo** — en vivo (en curso), propuesta y registro final (finalizado sin registrar) y solo lectura con corrección (finalizado registrado). La tira de contadores de `03` queda superada por este panel.
- **L10** — Restricciones del contrato que la hoja respeta y deja escritas en el tablero: `takeAttendance` reemplaza la lista completa; no hay operación para cambiar el estado del ensayo, así que el modo se deriva y nunca se elige; el marcador «sin cerrar» del mes depende de `GET /rehearsals/{id}` (S3).
- **L11** — Los tableros no declaran ningún color fuera del sistema: se reemplazó `#20362e` por `var(--ink)` en `01` y `04`, y quedan solo tokens más los neutros ya declarados (`#e6e1d6`, `#b9b0a0`, `#3b3327`, `#000000` de mezcla y `#ffffff` sobre verde sólido).
- **L12 — Sesión pausada por el owner** («voy a pausar esta sesión apaga todo lo que hayas levantado»). Estado al pausar: canvas de diseño detenido, sin jobs en segundo plano, sin servidor de desarrollo levantado y **sin commits**: todo el trabajo vive en el árbol de trabajo (`docs/api/auth-openapi.yaml`, `src/lib/api/{schema.d.ts,types.ts,index.ts,endpoints/rehearsals.ts}`, `src/lib/api/endpoints/rehearsals.test.ts`, `design/system.md`, `design/system.html`, `design/rehearsals/{01,02,03,04}.html`, `design/rehearsals/design.json`, `odd/tasks/rehearsals.md`). Verificado en ese punto: `tsc` 0, `biome check` 101 archivos limpio, 51 tests en 8 archivos. Al reanudar: T2-T6 esperan la vuelta del owner sobre **qué ajustar en la hoja del 04** (convocatoria dentro del panel, editar/cancelar el ensayo, prellenado del modo B, hoja del líder en móvil).
- **L13** — Reanudación con **una segunda sesión de Gentle Shell a cargo del back**. Autorización del owner: pedirle al back bajo su permiso, avisando antes qué se le pide. Pedido enviado (aceptado para entrega) con cinco puntos y su evidencia en la spec vendoreada: **1** `GET /rehearsals/{id}` con la nómina y la asistencia **de todas las personas** —aclaración explícita del owner: la app es de gestión primero, él crea las personas con teléfono y el registro las linkea, así que la marca nunca puede ser solo la del usuario autenticado—; **2** operación para mover `state` o la regla exacta de derivación; **3** la ubicación del ensayo necesita nombre y el catálogo coordenadas, porque hoy `Item.location` usa `Location` (`:1300-1312`) y `RehearsalRequestDto`/`RehearsalResponseDto` usan un `PGpoint` suelto sin nombre (`:1499-1516`); **4** `PUT /rehearsals/{id}`, que no existe: hoy un ensayo mal cargado solo se arregla borrando, y eso se lleva la asistencia; **5** formato de cable de `Instant` y reposición de `ProblemDetail` y los 4xx.
- **L14** — El owner reemplaza la vuelta sobre el tablero 04 por una regla más amplia (S11): **diseñar todas las pantallas antes de implementar**, formularios y modales incluidos.
- **L15** — Decisión del owner sobre el mapa (S12): botón con el nombre que abre el GPS, **sin mapa embebido**. Consecuencia de diseño: los tableros siguen autocontenidos y sin URLs externas, y el contrato solo necesita nombre + coordenadas; no hay proveedor de tiles, API key ni consentimiento de terceros.
- **L16** — Escritos `design/rehearsals/05-formulario-de-ensayo.html` (alta como hoja lateral de 520, edición prellenada con aviso de asistencia registrada, bloque de estado marcado como pendiente del back, borrado con el costo escrito, estados de los controles y el alta/edición en móvil) y `design/rehearsals/06-convocatoria-y-vacios.html` (convocatoria a mano con delta `2 altas · 1 baja`, respuesta del músico en sus tres situaciones, cuatro vacíos con su acción y la hoja del líder en el teléfono en modo en curso y en modo corrección). `04-calendario-y-lista.html` se ajustó: la ubicación pasó de `<p class="place">` a un `button.placebtn` con el nombre que abre la app de mapas. `design.json` declara los seis tableros. Altos del manifiesto estimados (L7).
- **L17** — Vuelta del owner sobre el diseño: **05 y 06 aprobados sin cambios**; el calendario bien, con dos correcciones de fondo (S13). (1) **La hoja antes de registrar solo marca vino / no vino**: se reemplazó el control de cinco botones por **dos** (`Asistió` / `Faltó`) en los modos A y B, y la respuesta del músico pasó a ser una **etiqueta de lectura** (`Confirmado` / `No va` / `Sin responder`) al lado del nombre. El motivo es que las cinco marcas del contrato mezclan dos actos distintos: `respond` es del músico y `takeAttendance` del líder. (2) **Nuevo panel D · preview de quién va a venir**: antes del ensayo, solo lectura, con la misma lista y las mismas etiquetas que el panel C y **visible para todo el mundo**, con los contadores van a venir / no van / sin responder. Los cuatro estados del panel quedaron declarados en el meta y en el manifiesto. Además la ubicación también es botón en la tarjeta del móvil del músico, no solo en el panel ancho.
- **L18** — Al dibujar las dos marcas apareció un problema del modelo: con un solo campo `Member.attendance` de cinco valores, marcar `ATTENDED` borra el `CONFIRMED`. El owner lo confirma como pedido al back (S14): **«Para tener un control de lo que dijo que iba a hacer y lo que terminó haciendo.»** Sexto punto enviado a la sesión del back (aceptado para entrega): `response` (`INVITED`/`CONFIRMED`/`DENIED`) y `attendance` (`PENDING`/`ATTENDED`/`MISSES`) como campos separados, cada operación escribiendo solo el suyo, más qué pasa con la migración de las filas ya guardadas. En el diseño, el panel C pasa a mostrar por persona **la marca y lo que había dicho**, y el resumen señala el caso que interesa: quien confirmó y faltó.
- **L19** — **Diseño cerrado.** «ahora está todo perfecto». El owner fija además la secuencia de la implementación: «empieza con la implementación cuando el back termine su parte», así que T2-T6 esperan el `auth-openapi.yaml` actualizado y no arrancan antes. Estado de los seis pedidos al back: dos mensajes, ambos **aceptados para entrega**, sin respuesta todavía. Verificación del diseño en este punto: los tres tableros tocados (`04`, `05`, `06`) pasan el chequeo de balance de etiquetas con el parser de `html.parser`, `design.json` declara los seis y el canvas está abierto en `http://127.0.0.1:51592/ccW5YDJ2FFJVnJE0jC8BZdv4hF0VOK5x/d/rehearsals/`. Sin commits: todo sigue en el árbol sobre `docs/odd-and-agents`.
- **L20 — Contrato 1.1.0 entregado y vendoreado.** El back publicó `docs/api/auth-openapi.yaml` **1.1.0** (48 paths, 68 operationIds, +1.613/−547 líneas) en la rama `feat/rehearsal-api-contract` de `Banda`, sin push. Lo copié al repo y regeneré `src/lib/api/schema.d.ts` con `corepack pnpm api:types`. Lo que cambió contra la 1.0.0:
  - **Renombrados (7)**: `list`→`listRehearsals`, `create`→`createRehearsal`, `delete`→`deleteRehearsal`, `addPersons`→`addRehearsalMembers`, `removePersons`→`removeRehearsalMembers`, `listPersons`→`listRehearsalMembers`, `respond`→`respondToRehearsal`.
  - **Nuevos (6)**: `getRehearsal` (`GET /rehearsals/{id}`, con `musicians[]` de **todas** las personas convocadas y `groupIds[]`), `updateRehearsal` (`PUT /rehearsals/{id}`, reemplazo completo, responde `{rehearsal, convocation:{retained,removed,invited}}`), `updateRehearsalState` (`PUT /rehearsals/{id}/state`, `RehearsalStateRequestDto`), `listRehearsalLocations`, `createRehearsalLocation`, `updateRehearsalLocation`.
  - **Esquemas nuevos**: `RehearsalLocationRequestDto`, `RehearsalLocationResponse`, `RehearsalStateRequestDto`, `RehearsalUpdateResponseDto`, `RehearsalPersonResponse`, `AttendanceResponseRequestDto`.
  - **`RehearsalRequestDto`**: `date` y `duration` pasan de `Instant`/`partial-time` objeto a **`string`** (`date-time` con ejemplo `2026-12-08T20:00:00Z`, `duration` con ejemplo `01:30:00`); el `PGpoint` de `location` desaparece y entra `locationId?: number | null`.
  - **`RehearsalResponseDto.location`** → `RehearsalLocationResponse | null` (`{id, name, point, active}`), catálogo **propio de ensayos**, separado del de ítems: `Location` y todo el flujo de ítems quedó intacto.
  - **Errores**: `ProblemDetail` y 400/401/403/404 con `application/problem+json` en todas las operaciones autenticadas (la 1.0.0 era de un build viejo).
  - **No pedido, a saber**: `POST /rehearsals` sobre un horario ocupado ahora es 400 con `detail` (antes 500 sin mensaje), y `servers:` sale `http://localhost:8080` por springdoc, no `https://auth`.
- **L21 — Dos avisos del back que la implementación tiene que respetar.** (1) **La convocatoria de `updateRehearsal` es exactamente la unión de los grupos**: una persona sumada a mano con `addRehearsalMembers` que no pertenezca a un grupo convocado **se cae en la próxima edición**, así que la hoja de edición tiene que avisarlo antes de guardar. (2) El **sexto pedido (S14, separar respuesta y asistencia) no está entregado**: `Member` sigue con un solo `attendance` de cinco valores. Se implementa contra lo que hay y se adapta cuando llegue; reclamado al back.
- **L22 — Implementación arrancada; T4 parada por decisión del owner.** Estado tras la entrega del back: **T0b** (14 wrappers, 15 tests; `tsc` 0, `lint` 0 sobre 103 archivos, 57 tests), **T2** (194 claves nuevas por archivo, 283→477, sets idénticos, solo adiciones) y **T3** (4 lecturas, 8 Server Actions, 25 tests unitarios de las reglas puras; `tsc` 0, `lint` 0 sobre 106, 82 tests). Después T2 ganó 8 claves más para cerrar sus flecos: `dashboard.nav.rehearsals`, los seis códigos de validación de la acción y el aviso de convocatoria reducida, hasta **485 claves por idioma**.
- **L23 — Hallazgo que frena las pantallas.** La sesión **no expone el rol del usuario ni su `Person`**: `getSession()` solo trae tokens, `GET /users/me` devuelve `{id, name, email}` sin autoridades, y los roles solo existen en `GET /users/`, que lista a todo el mundo. Consecuencia: `RehearsalViewerSituation.mayMark` es `null` y el panel no puede decidir si quien mira es el líder. Decisión del owner ante la pregunta: **parar T4 y esperar al back** en vez de mostrar una hoja editable que fallaría con 403 o de dejarla muda en solo lectura. T5 depende de T4, así que también espera.
- **L24 — Cinco preguntas enviadas al back** (aceptadas para entrega): (1) la **sexta** (S14) sin entregar; (2) **alcance de `GET /rehearsals`**: ¿un `ADMIN`/`GROUP_LEADER` recibe todos los ensayos del mes o solo los suyos? Sin eso un líder no convocado ve el mes vacío; (3) **rol y persona en la sesión** (`/users/me` con `role` y `personId`, o `{myPersonId, mayMark}` en el detalle), que es lo que desbloquea la hoja; (4) **semántica de `PGpoint`**: cómo se expresa «sin coordenadas» (omitir, `null` o `{isNull:true}`) y si `x`/`y` son (lat, lon) o (lon, lat) — invertirlos manda al líder al otro lado del mundo; (5) un flag **`attendanceRecorded`** en la fila del listado, porque hoy el mes necesita un `GET /rehearsals/{id}` por cada ensayo finalizado para saber cuáles quedaron «sin cerrar» (N+1 por render).
- **L25 — Contrato 1.3.0 y feature implementada.** El back publicó **1.3.0** con las cinco respuestas y la sexta ya dentro (1.2.0): `Member` con `response` y `attendance` separados y `PENDING` explícito; `GET /rehearsals` con alcance real (`ADMIN`/`GROUP_LEADER` todos, `MUSICIAN` solo los suyos, ordenado por fecha) y con `convoked`/`marked`/`attendanceRecorded` en la fila, que elimina el N+1 del mes; `GET /users/me` con `role`, `personId` y `groupId`, que permite `mayMark = ADMIN || (GROUP_LEADER && groupId ∈ groupIds)`; `PGpoint` reducido a `{x, y}` con **x = longitud, y = latitud** y «sin coordenadas» = omitir o `null`; y el perfil con `noAnswer`/`unmarked`/`confirmedButMissed`. Vendoreada y regenerada; `T0b` y `T3` resincronizados contra ella.
- **L26 — Pantallas entregadas.** `T4a` agenda (mes, chips, marcador «sin cerrar», dos señales por ensayo, panel derecho con la hoja desde `xl`, vacíos, entrada de navegación), `T4b` hoja con las cuatro caras y su ruta, `T4c` alta y edición con el control de estado, `T4d` convocatoria a mano y borrado. Decisiones del owner en el camino: el botón de ubicación usa el **esquema `geo:` nativo** (no un proveedor de mapas), la hoja embebida es `h2` porque la página ya tiene su `h1`, y el panel derecho aparece desde `xl` —a 768 px el mes quedaría en 180 px—. Verificación acumulada: `tsc` 0, `lint` 0 sobre 118 archivos, **145 tests en 13 archivos**.
- **L27 — Huecos que quedan, con su causa.** (1) La línea «Dijo que venía · confirmó el 12/03» pierde la fecha: la wire no trae marca de tiempo de la respuesta. (2) «La registró X el …» no se puede pintar: el detalle no dice quién registró la lista. (3) La convocatoria no puede mostrar el grupo de cada persona: `listRehearsalMembers` y `Member` solo dan `{id, name}`. Los tres son pedidos al back, no defectos del front. (4) `form.groupEmpty` quedó sin implementar porque el catálogo de grupos no dice cuántos miembros activos tiene. (5) `CustomSelect` y `TagEditor` no reenvían `aria-invalid`/`aria-describedby`, así que el error de ubicación y de grupos no queda ligado por `describedby`.
- **L28 — Verificación final.** `corepack pnpm exec tsc --noEmit` exit 0 · `corepack pnpm lint` exit 0 sobre **118 archivos** · `corepack pnpm test` **150 tests en 14 archivos** · `corepack pnpm build` exit 0 con las cuatro rutas nuevas y dinámicas: `/[lng]/dashboard/rehearsals`, `/new`, `/[id]` y `/[id]/edit`. El contraste no se midió con navegador: las pantallas nuevas solo usan los tokens del sistema, cuyo contraste mínimo ya está verificado en `design/system.md` (4.6:1 en texto pequeño, 3.43:1 en límites de control), y ningún componente introduce un color propio. Los cinco tests de `rehearsal-action.test.ts` son de caracterización, escritos sobre una rama ya implementada: prueban el orden bajas-antes-que-altas, que una baja rechazada no dispare el alta, el rechazo de un delta vacío y la revalidación de las dos rutas, pero no hubo RED previo porque la rama ya existía.

  **Corrección honesta de este mismo cierre**: la primera corrida completa salió con código 1 sin ningún test fallando (presión de workers, 14 en paralelo) y la segunda, con `--pool=threads`, falló de verdad: `RehearsalForm › navigates to the rehearsal the write produced` afirmaba `router.push` sin esperar al efecto que lo dispara. Se arregló en la causa —`waitFor` en la aserción, y `biome format` en el test de la acción—, no repitiendo la corrida hasta que pasara. Estado final con **seis corridas consecutivas, tres con el pool por defecto y tres con `--pool=threads`: 150 tests en 14 archivos, sin fallos**. Lección: un run verde no prueba determinismo; el pool cambió el resultado.
- **L29 — Los cinco commits y su frontera.** `0e79ab1` `docs(api)` el contrato 1.3.0 y los tipos generados · `afc2888` `feat(api)` las dos capas, el modelo de vista y la acción con su operación de convocatoria (+2.497 líneas) · `85adb16` `feat(i18n)` la copia · `96570b2` `feat(rehearsals)` las cuatro pantallas y la entrada de navegación · `2b1151a` `docs(odd)` el diseño y este documento. El árbol quedó limpio. Cuatro slices exceden el presupuesto advisory de 400 líneas y no se partieron por una razón: `0e79ab1` es documento y tipos generados (no hay nada que revisar a mano), `afc2888` y `96570b2` son capas y pantallas interdependientes —partir una capa de sus tests deja un commit que no compila—, y `2b1151a` son los seis tableros aprobados más este registro. La cadena entera acumulada son 26.165 líneas contra `origin/master`, así que al publicar hay que elegir forma: un PR por slice o un solo PR con el historial completo. La revisión nativa no puede tomar el conjunto (ya pasó en esta rama con `lens_context_budget_exceeded`), pero **cada slice sí entra como candidato propio**.
- **L30 — Revisión nativa del slice de capas: tres críticos, corregidos.** El candidato completo (38 archivos) volvió a dar `lens_context_budget_exceeded`: no se crea autoridad y reintentarlo no puede funcionar. Por decisión del owner se revisaron los slices por separado, empezando por `afc2888` (10 archivos, 2.548 líneas) con tres lentes —`risk`, `resilience`, `reliability`— y linaje `review-9cef04242498ece7`, riesgo medio, presupuesto de corrección 200. Los tres revisores y el refutador corrieron (4 corridas, ≈$0,10) y el refutador devolvió **tres hallazgos CRITICAL, los tres `introduced`**: (R1-001, determinístico) `applyConvocation` hacía las bajas antes que las altas y, si el alta fallaba, las bajas quedaban hechas y se informaba error; (R4-001) el mismo defecto desde el reintento: la baja ya ocurrió, la ficha quedaba vieja y reintentar la repetía; (R4-002) `attendancePayload` reenviaba el valor guardado de cada fila no tocada hacia un endpoint que **reemplaza la planilla completa**, así que dos líderes podían pisarse y el segundo revertía las marcas del primero.
- **L31 — La corrección, y dónde se detuvo la validación.** Corrección commiteada como `3becb82` (177 líneas de diff contra las 150 declaradas, dentro del presupuesto de 200): **las altas van primero**, de modo que un alta rechazada no deja a nadie afuera y una baja rechazada solo deja a alguien todavía convocado; el camino de error **revalida** y devuelve el delta efectivamente aplicado; y la asistencia lee la planilla actual antes de escribir y **se niega a sobrescribir una marca que no vio** (`attendanceChanged`), con revalidación para que la pantalla vieja se corrija sola. Seis tests nuevos fijan las dos reglas (109 en el slice, **156 en la rama**), `tsc` 0 y `lint` 0 sobre 119 archivos. Lo que **no** se pudo: el **validador dirigido**. Su binding se aceptó para el pronóstico (1 corrida, `pi_host_relay`, rol `review-validator`) y el reenvío con `reviewerRunAcknowledged` fue rechazado tres veces por `capture-binding-rejected` con hashes distintos entre intentos textualmente idénticos; el primer rechazo se debía a que el binding vigente incluía un bloque `validationRequest` que faltaba, pero aun completo el reenvío no coincide con el que el proveedor espera. Sin veredicto no hay cierre: el linaje queda en `correction_required`, el código corregido y verificado por mi suite, y la revisión **no aprobada**. No se reintenta más: la herramienta declaró el paso sin autorización nueva.
- **L32 — El slice de pantallas quedó sin revisar.** `96570b2` no llegó a ofrecerse: el primer linaje sigue abierto en `correction_required` y la ruta de validación mostró el defecto de binding. La decisión de intentarlo igual, con el riesgo conocido, queda del owner.
- **L33 — El botón de ubicación cambia de esquema.** Con `geo:` el botón no hacía nada en un iPhone: Safari en iOS no maneja ese esquema. Decisión del owner, ante el aviso: un enlace de mapas que también sirva en iOS. Queda `https://maps.google.com/?q=<lat>,<lon>`, que es un universal link —abre la app instalada donde la hay y el navegador donde no— y conserva las coordenadas como `latitud,longitud`, el orden que Google y Apple leen igual. Sin mapa embebido, sin API key y sin detección de plataforma. El test existente ya fijaba ese orden, así que el cambio queda pinneado.

- **L34 — QA escrita antes de probar.** El owner pide «probar todo y asegurarse de que funcione», así que la sección `## QA` fija **49 casos** en doce bloques —acceso y permisos, agenda, las cuatro caras, asistencia, convocatoria, alta y edición, borrado, ubicación, hora y zona, copia, responsive y accesibilidad, y errores— cada uno con su criterio de aceptación, más ocho datos que hay que dejar preparados en el back y cinco cuentas para los permisos. Se escribió antes de ejecutarla para que nadie improvise, y **no se ejecutó**: el back no estaba arriba (`localhost:8080` sin respuesta), y sin él toda pantalla degrada a su estado de error. Lo único observado en runtime hasta ahora: la app arranca, las cuatro rutas se registran y el proxy redirige al login de cada idioma.
- **L35 — Los defectos del back se reportan.** Autorización del owner: si durante la QA aparece un error que es del back, se le reporta a su sesión. No se parchea en el front ni se disimula en la UI, y el reporte lleva verbo y endpoint, request exacto, respuesta exacta con `status` y `body`, fecha y hora, la línea del contrato 1.3.0 que incumple y qué se esperaba. Un caso solo se cierra con evidencia: captura o texto de la respuesta.
- **L36 — Segunda entrega del back: `/users/` arreglado.** El back mandó el YAML a `vdc_react/docs/api/auth-openapi.yaml` (319 líneas de diff, todo alrededor de una ruta): `GET /users/` pasó de responder `User` —que en producción daba **500** por el `lateinit` de `User.person` y la recursión `person` ↔ `Person.user`— a `UserProfileResponse[]`, la misma forma que `/users/me` con `role`, `personId` y `groupId`, y con `name` cayendo al email cuando la cuenta no tiene persona. El schema `User` desapareció y con él el subgrafo que solo era alcanzable por ahí (`Category`, `Group`, `GrantedAuthority`, `Person`); los endpoints que sirven esas filas ya respondían `CategoryResponse`, `GroupResponse`, `PersonResponseDto` y `CatalogEntryResponse`, así que **nada de lo que este front lee cambió de forma**. Seis operaciones de ensayo ganaron `summary`/`description` con su regla. Sin cambios de path ni de `operationId` (48 y 68). Tipos regenerados y un solo consumidor del alias borrado: `allUsers`, que ahora devuelve `UserProfileResponse[]`. Verde: `tsc` 0, `lint` 0 sobre 119 archivos, 156 tests. Queda desbloqueado el punto de QA que decía que `/users/` devolvía 500.
- **L37 — El back está arriba y sus restricciones entran en la QA.** Verificado por mi cuenta contra `http://localhost:8080`: `version: 1.3.0`, 48 paths, 401 sin token y 400 en login vacío. El back reportó siete restricciones que condicionan los datos de prueba —migraciones `V6`–`V8` aplicadas con columnas viejas sin mapear, la data histórica leyendo `response=INVITED`, la edición que borra filas, el horario de un ensayo cancelado que sigue ocupado, el nombre de sede único, `takeAttendance` que no crea filas y el listado sin filtro de fecha— y el mecanismo real de las cuentas: `signup` exige invitación y crea músicos, el líder se nombra con `PUT /groups/{id}/leader`, y el admin viene del seed. Las siete quedaron escritas en la checklist, junto con las cuentas, antes de ejecutar un solo caso.
- **L38 — QA en curso: cuatro hallazgos, tres arreglados.** Ejecutada contra el back real (`1.3.0`) con el build de producción y las cinco cuentas del back. **Verde hasta acá**: A2 (alcance del listado por rol), A3/A4 (marca solo el líder de la sección convocada: `leader.a` ve los dos botones y guardar, `leader.b` y `musician.a` ven solo lectura), B1 («sin cerrar» una sola vez en el mes, sobre el único finalizado sin marcas), C1–C5 (las cuatro caras, y en `done` la marca con la respuesta al lado: `Faltó` + `Confirmado`), H1/H3 (sede con punto abre el enlace de mapas; sin punto, texto), J1 (las dos lenguas resuelven en runtime), y el prerrequisito del build de producción.
  **Cuatro defectos del front, todos con evidencia y ninguno visible en la suite**: `QA-F01` `sessionFromAuthResponse` trata `tokenExpiresIn` como segundos y el back lo manda en milisegundos (3.600.000 para un token de una hora), así que la expiración queda ~41 días en el futuro; **pendiente**, necesita que el back documente la unidad. `QA-F02` la guarda de planilla vieja **nunca se disparaba**: en `live` todas las filas viajan con su marca guardada, así que todas parecían «la está cambiando el líder»; arreglado y verificado con dos pestañas (la vieja es rechazada y la marca de la primera sobrevive). `QA-F03` el aviso de planilla vieja se pintaba como clave cruda (`dashboard.forms.errors.attendanceChanged`), porque la copia estaba en otro namespace; arreglado. `QA-F04` desmarcar una fila la dejaba vacía en pantalla pero el guardado reenviaba la marca anterior: eran dos defectos —el payload sustituía `PENDING` por el valor guardado y el lector del formulario rechazaba `PENDING` como marca—; arreglado y verificado (la fila queda en `PENDING` en el back).
  **Tres casos míos estaban mal escritos**, no el código: A3 y A4 se probaban sobre un ensayo `preview`, donde no hay botones para nadie, así que se movieron al ensayo en curso; y C4 esperaba la frase «Dijo que venía» con fecha, que la wire no puede dar. Corregidos en la checklist.
  Pendiente de ejecutar: A1/A5, B2–B5, D1 formal, E, F, G, I, K y L.
- **L39 — QA: bloques E, F, G, I, K cerrados, y `QA-F01` resuelto.** `QA-F01` quedó confirmado por el back —`tokenExpiresIn` está en milisegundos y lo deja así, ya documentado con descripción, ejemplo y mínimo—; el contrato se refrescó desde el back corriendo (el diff eran exactamente esas cuatro líneas), la conversión perdió el `×1000` y una sesión de navegador registra **60 minutos** en vez de 41 días (`8d63fbc`). **E**: el diálogo de convocatoria lista la nómina y los candidatos, «Aplicar» nace deshabilitado sin cambios, un alta manual dice `1 alta` y se aplica sin errores; y la trampa de la unión de grupos se confirmó en vivo: la persona añadida a mano fuera del grupo convocado **desaparece al editar**, con el aviso de la regla visible y sin navegar para que el operador lo vea. **F**: el alta por pantalla creó el ensayo y navegó a su hoja, el prellenado al editar devolvió `20/12/2026`, `18:00`, `01:30`, la sede y el grupo exactos, y el bloque de estado ofreció solo las transiciones permitidas desde `SCHEDULED`. **G**: la confirmación de borrado eliminó el ensayo (el back pasa a 404) y volvió a la agenda. **I**: escribir 18:00 en Madrid guardó `17:00Z` (invierno) y se relee 18:00. **K**: medido en navegador a 375, 1024 y 1440 — sin desborde horizontal en ninguno, hoja embebida solo a 1440, tabla del mes desde 768.
  Queda por ejecutar: A5 formal, B2–B5, F1, I2, J2/J3, K4 y L.
- **L40 — QA cerrada salvo `L1`.** Ejecutados los bloques que faltaban: **A5** la tarjeta de respuesta del músico funciona y escribe (`respond` → `CONFIRMED` en el back); **B2** la navegación de mes cambia la URL y los datos; **B3** los dos vacíos (mes y día) aparecen con su acción; **B4** el panel pinta el ensayo elegido con `date` e `id`; **B5** un ensayo de julio no aparece en diciembre; **F1** una fecha pasada deja el mensaje propio y no navega —y un alta vacía la frena la validación nativa del navegador, sin mensaje de marca, que es una diferencia con el diseño—; **I2** horario de verano: 16:00Z se lee 18:00 (§CEST) ✓; **J2** el enlace «Ensayos» lleva `aria-current="page"` en la agenda y en el detalle, y dice «Rehearsals» en inglés; **J3** cero voseo en 496 cadenas; **K4** el diálogo de borrado se abre con teclado, se cierra con Escape y **devuelve el foco** al botón; **L2** el 403 del líder ajeno nombra la sección en su `detail`; **L3** el 400 del back se muestra con su `detail` («An existing rehearsal coincides with the new one.») bajo el mensaje traducido. **Pendiente: `L1`**, que exige apagar el back a propósito; el proceso es de la sesión del back y hay que coordinarlo.
  Datos de QA dejados en la base de desarrollo: ensayos `756`–`760` y `778`, sedes `238`/`239`, y las cinco cuentas `qa.*@banda.test`. El ensayo `10` es previo a la QA.
- **L41 — Revisión visual en seis anchos: tres defectos de presentación corregidos.** Medido con navegador a 375, 390, 768, 1024, 1280 y 1440 sobre agenda, hoja en sus caras, formulario y diálogo: **sin desborde horizontal en ninguno** y sin recortes fuera de los chips del mes, que truncan a propósito. Tres cosas sí estaban mal: (1) **objetivos táctiles de 36 px** en los botones de marcar y en el enlace de ubicación, cuando el sistema usa 44 —el gesto principal de la feature en un teléfono, por debajo del mínimo de comodidad—; ahora a 44 y en móvil solo queda por debajo «Cerrar sesión», que es cromo previo. (2) **Los chips del mes decían `20:30 QA E…`**: se truncaba justo lo que identifica el ensayo. Ahora van a dos líneas —hora siempre legible, título con una línea completa y el resto en el nombre accesible y el tooltip— y el marcador «sin cerrar» pasó a un punto ocre con `role="img"`, porque una tercera línea de texto no entra con dos ensayos en una celda de 86 px. (3) **«1 de 1 confirmaciones»**: la concordancia se rompía; la frase pasa a «Confirmaciones incumplidas: {{count}} de {{confirmed}}», segura con cualquier número. Además el subtítulo decía «el mes a la izquierda, la lista a la derecha», que en un teléfono no describe nada: ahora es «El mes y la lista del día elegido.»
  **Límite declarado**: esto es Chromium con emulación de viewport y táctil, no dispositivos reales; Safari en iOS y Chrome en Android pueden diferir en detalles de render que acá no se ven.
- **L42 — QA cerrada: 48 de 49.** El back autorizó bajar y levantar el servicio, así que `L1` se ejecutó de verdad: con el back abajo la agenda pinta «No pudimos cargar los ensayos ahora», sin error crudo y sin quedarse en blanco, y al levantarlo la misma sesión vuelve a mostrar los datos sin re-loguear. `E4` también: una búsqueda sin resultados en la convocatoria muestra su vacío con la consulta y la acción a Miembros. **Único caso sin ejecutar: `H2`**, el botón de ubicación en un iPhone real; el resto se verificó en Chromium con emulación de viewport y táctil, que no equivale a Safari en iOS.
  Dos correcciones a los comandos que dio el back, con evidencia: `xargs -r` no existe en el BSD de macOS (`illegal option`), y la verificación del puerto corre carrera —`lsof` devuelve el PID si se consulta en el mismo instante del `kill`—. Y un aviso operativo: el `nohup ./gradlew bootRun &` lanzado desde un comando murió al cerrarse el grupo de procesos de ese comando; el back quedó arriba bajo un job gestionado de esta sesión, sirviendo `1.3.0` y con los datos de QA intactos.
- **L43 — Dos defectos más, del diálogo de borrado, y uno era global.** Mirando la captura a 375 aparecieron dos cosas que ninguna métrica daba: la fecha se imprimía como `12/&#x2F;12&#x2F;2026` y el cuerpo del mensaje salía **duplicado** (el de escritorio y el móvil a la vez). El primero no era del diálogo: i18next escapa las interpolaciones por defecto, así que **cualquier** valor con una barra o un apóstrofo viajaba como entidad —un nombre como «O'Connor» se habría visto igual de roto en cualquier pantalla—; se corrigió en `getOptions` con `interpolation: { escapeValue: false }`, que es lo que corresponde en React porque React ya escapa al renderizar. El segundo era una clase: el cuerpo de escritorio no se ocultaba en móvil. Verificado después: cero entidades y una sola frase en 375 y 1440, con la fecha en claro. Barrido además de resumen, inventario, miembros, ajustes y la cara `after` en los dos anchos: sin desborde y sin elementos fuera de la vista, así que la entrada de navegación nueva no rompió ninguna pantalla existente.
- **L44 — Los huecos que el checklist no cubría, cerrados, y un defecto más.** Cuatro cosas quedaron fuera de los 49 casos y se ejecutaron después: **contraste AA medido** sobre agenda, hoja en vivo, hoja registrada y formulario —**cero fallos** en los cuatro, calculado con la fórmula WCAG sobre los colores computados, no inferido de los tokens—; **la rotación de sesión** ejercitada de verdad, moviendo la cookie de expiración al pasado: el render responde 307 a `/api/auth/refresh`, el token cambia y la página vuelve con datos (`ce79158e9b → 6e03c72deb`), así que la aritmética nueva funciona en el camino real; **la cara `after` y el banner de error mirados a 375**, que pintan lo que deben; y **tabulación completa**: 39 paradas hasta las marcas, todas con indicador de foco visible.
  Y de mirar el banner salió **`QA-F07`**, el séptimo defecto: **el formulario perdía todo lo escrito cuando el back rechazaba**. Seis campos cargados, un 400 del servidor y la pantalla volvía vacía, porque los campos son no controlados y se resiembran de props. Ahora la acción devuelve lo enviado en el estado y el formulario resiembra desde ahí antes de caer al registro; verificado en el navegador —tras el rechazo quedan título, fecha, hora y duración— y pinneado con un test (163 en total).