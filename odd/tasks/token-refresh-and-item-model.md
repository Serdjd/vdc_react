# Feature: token refresh on the render path + Item model migration

Goal: make a stale access token recoverable from a server render (route handler that rotates and
persists the session cookies), and move the typed client from the removed `/instruments` +
`/uniforms` pair to the new `/items` contract, including the schemas it now defines.

## Specs

S1. The token refresh works from the render path: a page that needs the session with a missing,
    expired or unrecorded-expiry access token obtains a rotated one and renders, instead of
    degrading to `null` or rendering an empty dashboard (human: "hay que implementar el refresh del
    token en la web").

S2. `docs/api/auth-openapi.yaml` is the spec the human supplied as "el nuevo openapi con los
    cambios realizados" (57 `operationId`s), and every one of them exists as exactly one typed
    client function named after its `operationId`, using the exact HTTP method, path, path params
    and query declared there.

S3. The schemas the new spec defines exist as typed exports, and the changed ones follow it:
    `Item`, `ItemAssignment`, `ItemUpdateRequest` (new); `Category`, `Person`,
    `PersonUpsertRequest`, `InventoryItemResponse` (changed). Human: "que interfaces faltan para el
    cliente".

S4. The inventory is the Item model: `items` (`GET /items?type=`), `item`, `updateItem`, `assign`
    (`PUT /items/assignments`), `returnItem` (`PUT /items/assignments/{personId}/{itemId}/return`),
    `changeLocation` (`PUT /items/{id}/location`), `changeStatus` (`PUT /items/{id}/status`),
    `itemHistory`; `createInstrument` posts `/items/instruments` and `createUniform` posts
    `/items/uniforms`.

S5. No operation the new spec removed survives in the client: `instruments`, `instrument`,
    `uniforms`, `uniform`, `updateInstrument`, `updateUniform`, `changeInstrumentLocation`,
    `changeInstrumentStatus`, `changeUniformLocation`, `changeUniformStatus`, `instrumentHistory`,
    `uniformHistory`, `assignInstrument`, `returnInstrument`, `assignUniform`, `returnUniform` are
    gone from `src/lib/api/endpoints/` and from `src/lib/api/index.ts`.

S6. The dashboard keeps working on the new model: instrument and uniform totals come from the
    single inventory read split by `itemType`, recent assignments from that same read, and
    `/[lng]/home` still builds and renders.

S7. Exactly one implementation calls `POST /auth/refresh`. A rejected rotation clears the session
    and lands the user on `/[lng]/login`; the `next` parameter only accepts a local path.

## Tasks

| ID | Covers | Route | Commit |
| --- | --- | --- | --- |
| T1 | S1, S7 | inline | bb63b1c |
| T2 | S2, S3, S4, S5, S6 | inline | pending |
| T3 | S2 (doc drift) | inline | pending |

## Log

L1. Human, verbatim: "/Users/sergiodobladomunoz/Library/Application Support/JetBrains/IntelliJIdea2026.2/openApiExport/auth-openapi_1.yaml este es el nuevo openapi con los cambios realizados, hay que implementar el refresh del token en la web, comprueba que está implementado y que no, además de que interfaces faltan para el cliente".

L2. Decision (human, choice prompt): "Las dos cosas, refresh primero" — refresh on the render path
first, then the Item model migration as a separate unit.

L3. Evidence (verification before planning, read-only). The refresh already exists and already
matches the new spec: `RefreshTokenRequest` (`token`, `refreshToken`, `userAgent`, `ipAddress`, all
required) and `AuthResponse` are unchanged between the vendored spec and the new one, and
`src/lib/api/client.ts` sends exactly those four fields. What was missing is the render path: Next
16 forbids cookie writes during a Server Component render, so a page could not rotate and degraded
instead. `refreshToken()` in `src/lib/api/endpoints/auth.ts` had no caller while the client
duplicated the POST as a raw `fetch`.

L4. Evidence (Next 16 bundled docs, `node_modules/next/dist/docs/`). Cookies are writable in Server
Functions and Route Handlers only (`cookies.md:72-82`); the documented way to redirect and set
cookies at once is `NextResponse.redirect` + `response.cookies.set`
(`backend-for-frontend.md:657-684`); proxy must not be used for session work
(`16-proxy.md:31`) and runs on every request (`proxy.md:240`). Design therefore: a route handler at
`/api/auth/refresh`, with `src/proxy.ts` left as the optimistic cookie-presence check.

L5. Decision (agent, technical): rotation is split into an exchange (HTTP only, no persistence) and
persistence, so both the client and the route handler share one implementation without an import
cycle. `next` is validated to a local path to avoid an open redirect.

L6. Inventory of the delta between the new spec and the client (read-only, before any write): 8
operations missing (`items`, `item`, `updateItem`, `assign`, `returnItem`, `changeLocation`,
`changeStatus`, `itemHistory`), 2 pointing at removed paths (`createInstrument`, `createUniform`),
16 removed operations still exported, 3 missing types (`Item`, `ItemAssignment`,
`ItemUpdateRequest`) and 4 changed (`Category`, `Person`, `PersonUpsertRequest`,
`InventoryItemResponse`). Blast radius of the removal: `src/app/[lng]/home/page.tsx` and the
re-exports in `src/lib/api/index.ts`.

L7. Decision (agent, technical): the dashboard splits `GET /items` by
`InventoryItemResponse.itemType` instead of sending the `type` query, because the spec declares that
query as an open string with no enum while the response carries the family per row. `items()` still
accepts `type` as a pass-through. Totals stay exactly two; a row of any other family is not counted
instead of being guessed into one.

L8. Decision (agent, technical): rotation lives in `src/lib/auth/rotation.ts` as `exchangeSession`
(HTTP only) plus persistence at the caller, so the client and the route handler share one
implementation without a module cycle. `refreshToken()` left the public surface: nothing may bypass
the persistence step. The operation is still implemented, under that name.

L9. Evidence (T1, commit `bb63b1c`): `npx tsc --noEmit` and `npx biome check` clean, `next build`
registers `/api/auth/refresh` as a dynamic route, a Node probe over `localPath` (absolute URL,
protocol-relative, backslash, control character and `javascript:` all reduced to `/`),
`loginPathFor` (`/en` → `/en/login`, unknown locale → `/es/login`) and the cookie lifetimes passed,
and a grep confirmed `rotation.ts` is the only caller of the backend endpoint.

L10. Evidence (T2): the spec is vendored and the types regenerated with `npm run api:types`; a Node
coverage check parsed all 57 `operationId`s and found every one implemented and every path called
(8 of them through the shared catalog helper), with no removed path, function or barrel export
surviving, and `Item`, `ItemAssignment`, `ItemStatus`, `ItemUpdateRequest` exported from `types.ts`.
`npx tsc --noEmit`, `npx biome check` and `next build` clean. The generated `schema.d.ts` and the
vendored YAML are data, not authored lines, so the commit slice is measured on the authored code.
