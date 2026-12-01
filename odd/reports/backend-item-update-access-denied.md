# Reporte para el agente de backend — `PUT /items/{id}` rechaza con `500 Access Denied`

Fecha: sesión de verificación del 2026-11-29. Origen: prueba manual del frontend (`vdc_react`)
contra el backend local de :8080.

## 1. Resumen

Editar un ítem desde la ficha (`operation=update`) no se puede guardar: el backend responde **HTTP 500
con `{"detail":"Access Denied"}`**. El mismo token y el mismo ítem se leen sin problema (`GET
/items/{id}` → 200). No es un problema del frontend: el cuerpo enviado valida contra
`ItemUpdateRequest` y el fallo ocurre en autorización, no en el payload.

## 2. Entorno

- Frontend: Next 16 en `:3000`, backend Java en `:8080` (mismo host).
- Cuenta de pruebas: `sergiodobladomunoz@gmail.com` (contraseña provista por el dueño del proyecto).
- El cliente adjunta `Authorization: Bearer <accessToken>` en todas las llamadas; el token sale de
  `POST /auth/login` (respuesta `AuthResponse`: `{ token, refreshToken, tokenExpiresIn }`).

## 3. Reproducción mínima

```bash
# 1) token
curl -s -X POST http://localhost:8080/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"sergiodobladomunoz@gmail.com","password":"...","name":"..."}' |
  python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' > /tmp/tok

# 2) lectura: funciona
curl -s -o /dev/null -w '%{http_code}\n' \
  -H "Authorization: Bearer $(cat /tmp/tok)" http://localhost:8080/items/4      # 200

# 3) escritura: falla
curl -s -i -X PUT http://localhost:8080/items/4 \
  -H "Authorization: Bearer $(cat /tmp/tok)" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Bombardino","categoryId":3,"brand":"Yamaha YEP-321","locationId":2,"tagIds":[1]}'
# HTTP/1.1 500
# {"detail":"Access Denied"}
```

El cuerpo del paso 3 es exactamente lo que envía el frontend (`ItemUpdateRequest`, camelCase):
`{ name, categoryId, locationId?, tagIds[], brand?, size? }`.

## 4. Lo que dice el contrato

`docs/api/auth-openapi.yaml` declara para `PUT /items/{id}` **solo**:

```yaml
responses:
  "200": { description: "OK", content: { '*/*': { schema: { $ref: "#/components/schemas/InventoryItemResponse" } } } }
```

- En todo el documento no hay **ninguna** respuesta `4xx`/`5xx` declarada.
- No existe `components.securitySchemes` ni un `security:` global, así que el contrato tampoco dice
  cómo se autoriza cada operación.

Consecuencia para el cliente: cualquier fallo llega como "rechazo genérico" y no se puede distinguir
entre sesión inválida, permiso insuficiente, cuerpo inválido o error interno.

## 5. Alcance: lo que se sabe y lo que falta discriminar

| Prueba | Resultado |
|---|---|
| `GET /items/4` | 200 (lectura autorizada) |
| `GET /items` (listado y catálogos `/admin/catalogs/*`) | 200 |
| `PUT /items/4` (update de datos) | **500 Access Denied** |
| `PUT /items/{id}/status` | sin probar |
| `PUT /items/{id}/location` | sin probar |
| `PUT /items/assignments` y `/return` | sin probar |
| `PUT /people/{id}` (update de miembro) | sin probar |
| `POST /items/instruments` y `/items/uniforms` (alta) | sin probar |

**Estas cinco pruebas vacías son el discriminante más importante**: si *todas* las escrituras fallan
con el mismo cuerpo, el problema está en la configuración de seguridad para métodos no-`GET`
(p. ej. CSRF o una regla `anyRequest().authenticated()` mal compuesta) y no en `PUT /items/{id}`. Si
solo falla el update del ítem, es autorización específica de esa operación o de sus referencias
(`categoryId`, `locationId`, `tagIds`).

## 6. Hipótesis, en orden de probabilidad

1. **CSRF / regla por método.** Las lecturas `GET` pasan y la escritura cae en autorización: es el
   síntoma clásico de CSRF habilitado sin exención para una API con `Bearer`. Confirmación: el mismo
   `PUT` con el token funciona si se desactiva CSRF para `/items/**` o si se envía el token CSRF.
   Descarte: `POST /items/instruments` falla igual o funciona igual.
2. **El rol de la cuenta no cubre la escritura.** El token autentica (las lecturas pasan) pero el
   usuario no tiene el rol que exige el endpoint. Confirmación: decodificar el token y comparar sus
   authorities con las de `@PreAuthorize`/`SecurityFilterChain` para `/items/{id}`.
3. **Autorización sobre las referencias del body.** El update trae `categoryId`, `locationId` y
   `tagIds`; si el servicio valida que el usuario pueda mutar esos catálogos, un ítem con
   `categoryId=3` y `tagIds=[1]` dispararía el rechazo. Confirmación: enviar el mismo `PUT` sin
   `tagIds` (o con `tagIds: []`) y con `locationId` omitido.
4. **`AccessDeniedException` convertida en 500.** Aunque el rechazo sea legítimo, un
   `@RestControllerAdvice` está traduciendo la excepción a 500 con `{"detail":"Access Denied"}` en vez
   de devolver 403. Confirmación: buscar el handler que produce `detail` y ver si captura
   `AccessDeniedException` (Spring la mapea a 403 por defecto).

## 7. Qué necesita el frontend del backend

1. **Códigos correctos**: `401` sin token o token vencido, `403` con sesión válida pero sin permiso,
   `400/422` con cuerpo inválido, `404` si el ítem no existe (hoy se lee antes, así que 404 sería raro
   pero puede pasar en carrera).
2. **Cuerpo estable en los errores**: `{"detail": "..."}` o `{"message": "..."}` — el cliente ya lee
   `message | error | detail | title` y muestra ese texto al usuario.
3. **Contrato actualizado**: declarar en el OpenAPI los `4xx`/`5xx` de `PUT /items/{id}` y añadir
   `securitySchemes` (`bearerAuth`) con `security` por operación, para que el cliente generado deje de
   tratar todo fallo como genérico.

## 8. Criterio de aceptación

- `PUT /items/{id}` con un cuerpo válido y un usuario autorizado responde `200` con el
  `InventoryItemResponse` actualizado (incluido `tagIds` reflejando el array enviado).
- Un usuario sin permiso recibe `403` con `detail`, nunca `500`.
- Las cinco pruebas sin probar de la sección 5 quedan ejecutadas y su resultado anotado.
- El OpenAPI declara los errores de esa operación.

## 9. Anexo — cómo lo llama el cliente

- Endpoint: `PUT /items/{id}` (`src/lib/api/endpoints/items.ts`, `updateItem`).
- Cabeceras: `Authorization: Bearer <accessToken>`; `Content-Type: application/json`.
- Cuerpo: `ItemUpdateRequest` (`src/lib/api/schema.d.ts:939`), `tagIds` **reemplaza la lista completa**
  (un array vacío desasigna todas las etiquetas).
- Rotación de sesión: ante un `401` el cliente renueva el token una vez
  (`src/lib/auth/rotation.ts`) y reintenta; ante cualquier otro código no reintenta.
- Presentación: `item-action.ts` convierte el error en `code: "backend"` y el banner muestra
  «El servidor rechazó el cambio.» con el `detail` del backend al lado — así se vio
  `Access Denied` en pantalla.

---

## Addendum — RESUELTO (verificado contra el backend actualizado)

El backend publicó un contrato nuevo (`GET /v3/api-docs.yaml`, title "Inventory API") y el fallo de
autorización ya no ocurre. Verificado el 2026-11-29 contra `:8080`, sin dejar datos cambiados:

| Prueba | Antes | Ahora |
|---|---|---|
| `PUT /items/4` sin token | — | `401` `application/problem+json` → `detail: "Authentication is required"` |
| `PUT /items/4` con token, cuerpo `{}` | `500 {"detail":"Access Denied"}` | `400` → `detail: "JSON parse error: Cannot map null into type long…"` |
| `PUT /items/4` con token y cuerpo válido | `500 {"detail":"Access Denied"}` | `200` |
| Etiquetas `[] → [1] → []` | imposible guardar | `200 / 200 / 200`, persistió `[{"id":1,"name":"En reparación"}]` y volvió a `[]` |

El ítem 4 quedó idéntico: `Bombardino`, `categoryId 3`, `locationId 2`, `brand Yamaha YEP-321`,
`tags []`.

Lo que el backend añadió, comparado con el documento que estaba vendorizado:
`securitySchemes.bearerAuth` con `security` global; `400/401/403/404` documentados en 54 operaciones con
`ProblemDetail` (`type`, `title`, `status`, `detail`, `instance`, `description`); `info.title`
"Inventory API"; y la limpieza de 11 schemas de entidad filtrados (`Item`, `Person`, `Category`, `Tag`,
`Location`, `Group`, `ItemStatus`, `ItemAssignment`, `PlayedInstrumentType`, `Instant`, `Object`) a
favor de `ProblemDetail`, `InvitationResponse`, `RehearsalUserResponseDto` y `Summary` (46 → 39).

Con eso, el punto 7 de este reporte queda satisfecho salvo el detalle de contrato por operación: el
`security` no aparece a nivel de operación sino global, que es suficiente para el cliente.
