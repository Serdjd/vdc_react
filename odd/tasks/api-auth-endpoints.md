# Feature: typed API layer + real auth flow

Goal: replace the mocked auth flow (`src/component/login/action.ts`) with a typed, spec-driven
client for every operation of `auth-openapi.yaml` (auth, users, rehearsals, inventory, people,
catalogs, groups) and wire login, signup, refresh, profile, logout and route protection onto it.

## Specs

S1. Every operation of the spec exists as one typed client function named after its `operationId`,
    using the exact HTTP method and path declared in the spec, JSON request and response bodies.

S2. The client resolves its base URL from the `BACKEND_URL` environment variable; a missing value
    is a configuration error, never a silent fallback to a relative path.

S3. Response and request types are generated from the vendored spec copy at
    `docs/api/auth-openapi.yaml` via `npm run api:types` (openapi-typescript) into
    `src/lib/api/schema.d.ts`; hand-written types duplicate no schema.

S4. `POST /auth/login` stores `token` + `refreshToken` in httpOnly cookies and expires them with
    `tokenExpiresIn`. A rejected login returns a user-facing message instead of throwing an
    unhandled server error, and the form stays on screen.

S5. `POST /auth/signup` sends every required field of `RegisterUserRequest`
    (`email`, `password`, `username`, `surnames`, `invitationToken`, `phone`,
    `playedInstrumentTypeIds`) and, on success, stores the returned session.

S6. `GET /users/me` returns the authenticated `UserProfileResponse` for the current session. A 401
    on any authenticated call triggers exactly one `POST /auth/refresh` (sending `token`,
    `refreshToken`, `userAgent`, `ipAddress`), persists the rotated session and retries the
    original request once. A failed refresh clears the session. A refresh only runs where the
    rotated session can be persisted, that is inside a server action or a route handler: during a
    render an unusable access token is reported as unauthenticated instead of invalidating the
    refresh token the browser still holds, and a refused cookie write raises
    `SessionPersistenceError` instead of being swallowed.

S7. `/[lng]/home` requires a session: without a session cookie the request is redirected to
    `/[lng]/login`. Authenticated users that open `/[lng]/login` are redirected to `/[lng]/home`.

S8. Logging out clears the session cookies and returns to `/[lng]/login`.

S9. The existing visual design is untouched; `Registry` gains the fields S5 requires and every new
    user-facing string exists in both `en` and `es` locales.

S10. The dashboard renders real inventory figures and the recent assignments from the typed client
    (`GET /instruments`, `GET /uniforms`, `GET /people`), never placeholder values. When the backend
    cannot answer it shows an explicit unavailable state instead of zeroes, the shell still opens,
    and every new label exists in `en` and `es`.

## Tasks

- T8 (S10) dashboard fed by the real inventory endpoints — next commit

- T1 (S1, S2, S3) vendor the spec, add `openapi-typescript` + `api:types`, generate `schema.d.ts` — `74283ac`
- T2 (S1, S2, S6) core client: base URL, JSON, `ApiError`, one-shot refresh on 401 — `596f0f0`
- T3 (S1) endpoint modules: auth, users, rehearsals, people, instruments, uniforms, categories, groups, catalogs — `596f0f0`
- T4 (S4, S5, S8) session cookies + real server actions for login, signup, logout — `2e7e12a`
- T5 (S5, S9) `Registry` signup form + en/es locale keys — `2e7e12a`
- T6 (S7) `src/middleware.ts` route protection — next commit
- T7 (S1-S9) checks: `tsc --noEmit`, `biome check`, `next build` — next commit

Slice boundary: `74283ac` is large because it holds the vendored contract and the generated
`schema.d.ts`; neither line is authored by hand.

## Log

L1. "en la web ahora mismo hay solo datos prueba, realiza la inplementación de los endpoints que hay
en el siguiente openApi. /Users/sergiodobladomunoz/Library/Application Support/JetBrains/IntelliJIdea2026.2/openApiExport/auth-openapi.yaml"

L2. Decision (human): scope = full typed API layer + real auth flow (login, signup, refresh,
users/me, session cookies, middleware protecting /home, Registry signup). The dashboard keeps its
current placeholder numbers; wiring it to inventory endpoints is a separate feature.

L3. Decision (human): types are generated with `openapi-typescript` (new devDependency) from the
vendored spec, not hand-written.

L4. Evidence: the repository has no test runner (no vitest/jest in `package.json`), so the checks
are `npx tsc --noEmit` (clean), `npx biome check` on the authored files (clean), `npm run build`
(success) and a live `next dev` probe: `/es/home` without a cookie answers 307 to `/es/login`,
`/es/login` answers 200, and with a session cookie the two flip. `npm run lint` still reports the
format and `img` findings that already exist at `HEAD`; nothing new is attributed to this change.

L5. Decision (agent, within the authorized scope): the dashboard keeps its placeholder figures.
`/[lng]/home` only uses `GET /users/me` to show the logged in name and degrades to the plain shell
when the backend is unreachable, so the page stays usable without a backend.

L6. Native review lineage `review-d8dcb0784e41894b` (risk, resilience, reliability) produced four
severe candidate-caused findings (R1-001, R3-001, R3-002, R4-001) with one root cause: the refresh
path could rotate the session during a render, where Next refuses the cookie write, so the browser
kept an invalidated refresh token and middleware then trapped the user on the dashboard. Correction
applied: `saveSession` and `clearSession` raise `SessionPersistenceError` instead of swallowing the
refusal, `apiRequest` gained `mayRotateSession` and `currentUser()` uses it with `false` so a render
never rotates. S6 was rewritten to state that constraint.

L7. "ahora, aplica todos estos cambios que hemos hecho al dasboard y reemplaza los datos
hardcodeados de test con los endpoints de verdad" (human). Requirement S10 added: the dashboard now
reads `/instruments`, `/uniforms` and `/people` on the server, folds them into a view model and
renders totals, assigned and federated counts plus the five most recent assignments. A backend that
cannot answer renders an unavailable state, never invented figures. Dashboard copy could not join
the existing locale file: the Gentle AI safety policy blocks `public/locales/**` for reads and
writes, so it lives in `src/lib/i18n/resources/{en,es}/dashboard.json` and is merged into the `auth`
bundle. Verified against a mock backend: all four calls carried the session bearer, and the page
rendered the mocked names, items, counts and both locales.

L8. Native review lineage `review-5d0d13ee183042de` (risk, resilience, reliability) found four
severe candidate-caused findings on the dashboard work with two root causes: R1-SESSION-ROTATION,
R3-001 and R4-refresh-rotation, because the three render-time inventory reads used the default
rotating path and reintroduced the very bug `ed8fdbb` fixed; and R3-002, because sorting ISO
timestamps with `localeCompare` misorders variable fractional seconds (`.` sorts before `Z`).
Correction: the three reads accept `SessionOptions` and the page passes `mayRotateSession: false`,
and the assignment sort compares `Date.parse` instants. Verified with an expired access token: the
page renders the unavailable state and the backend receives zero `/auth/refresh` calls. This
lineage hit the same `correction_lines` refusal as `review-d8dcb0784e41894b`, so it is not retried
until the relay defect is fixed.

L9. On native 5.0.0 the same defect reproduces: lineage `review-d8f32216fff30d10` ran 3 lenses plus a
refuter over the corrected candidate (681 lines, 15 paths) and produced one severe finding,
R4-001: the render awaited the inventory reads with no deadline, so a backend that accepted the
connection and never answered kept the render pending and the unavailable state never rendered.
Fixed in `5fbaf3f`: `apiRequest` accepts `timeoutMs` and composes it with any caller signal, and the
render-time readers pass 2500 ms. The subsequent correction-plan capture was rejected with the
exact binding its own STATUS had just emitted, with the candidate untouched, so #4921 is not fixed
by 5.0.0 and no further capture is attempted.
