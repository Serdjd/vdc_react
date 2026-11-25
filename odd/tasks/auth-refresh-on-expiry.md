# Feature: rotate the session after the access token expires

Goal: an expired access token must renew the session transparently with `POST /auth/refresh`, and the
login screen must appear only when the backend actually refuses the refresh token.

## Specs

S1. Human report, verbatim: "hay un fallo con la autenticación, cuando caduca el token, en lugar de
    refescarlo me obligaa inciar sesión de nuevo".

S2. A session holding a valid refresh token and an expired access token renews on the next read and
    the user continues on the page they asked for. The login screen appears only when the backend
    refuses the pair.

S3. A rotation that could not run — 5xx, 429, a network failure, or an answer that cannot be read —
    does not destroy the session. An outage is not evidence that the refresh token is dead.

S4. A session that cannot be rotated at all (an empty access token, or any 4xx refusal) ends with
    exactly one login. It must never become a permanently degraded page that the proxy keeps
    bouncing back from `/login`.

S5. Nothing may begin trusting the expired access token. `SESSION_EXPIRES_AT_COOKIE` stays the only
    source of truth for staleness, and `needsRefresh` keeps deciding from it.

S6. The exchange is bounded in time, so a backend that accepts the connection and never answers
    cannot hold a navigation open.

## Tasks

| ID | Covers | Route | Commit |
| --- | --- | --- | --- |
| T1 | S2, S3, S4, S5, S6 — the fix | inline | 7db833a |
| T2 | all — the outcome matrix on the wire | inline | 7db833a |

## Log

L1. Human, verbatim: "hay un fallo con la autenticación, cuando caduca el token, en lugar de
    refescarlo me obligaa inciar sesión de nuevo".

L2. Reproduction (before the fix, against a stub faithful to the `RefreshTokenRequest`
    contract). One minute after the access token expired the browser no longer has its cookie —
    it lived exactly as long as the token — so the route sent `{"token":""}` and the stub answered
    400: the route expired every cookie and redirected to `/es/login`. With a stale-but-present
    token the same call answered 200 and redirected to `/es/dashboard`. The refresh therefore only
    worked inside the 30 s skew window.

L3. Diagnosis ranked six candidates before any edit (missing `token`, concurrent rotations,
    transient backend failures destroying the session, the `tokenExpiresIn` unit, the attempt marker
    suppressing real refreshes, `ipAddress: "unknown"`). The reproduction killed the ambiguity:
    candidate 1 is the cause, and candidate 3 is a second real defect in the same path.

L4. Decision (agent, technical): an independent verification pass over the first version found a
    blocker the reproduction had not covered. Classifying `400` as "unavailable" kept the cookies,
    so a browser holding the pre-fix cookies reached a permanently degraded dashboard while
    `src/proxy.ts` bounced `/login` back to the dashboard — a dead end worse than the reported bug.
    The rule became: any 4xx that is not 429, and an empty access token, end the session; only a
    backend that could not answer leaves it alone.

L5. Evidence (verification, after the fix). Walking `GET /api/auth/refresh` with an expired session:
    200 with a session → `/es/dashboard` and a fresh 30-day access cookie; 400, 401, 403, 404, 409
    and 422 → `/es/login` with every cookie expired; 429, 500, 503 and a 200 with an empty body →
    `/es/dashboard` with only the attempt marker and the session intact; no access cookie → one
    login. `tsc --noEmit` and `biome check src` clean.

L6. Deployment note: browsers that logged in before this change still hold a short-lived access
    cookie and will take one login after it lands. From then on the cookie outlives the token.

L7. Outcome (native review, lineage `review-0468c7c137f9ed81`). Three lenses plus a refuter found one
    blocking finding, `R4-001` (CRITICAL): the 5 s deadline aborts the rotation and maps the abort to
    `unavailable`, but an abort does not prove the backend did not process the rotation; a rotation
    committed with a lost answer leaves the browser holding a consumed refresh token, so the next
    attempt ends in a login. The correction raised the deadline to 20 s and states the asymmetry.
    The targeted validator **rejected** that correction (`cause: targeted_validator_rejected`), so the
    authority is escalated and this candidate carries no receipt.
    The demand in `R4-001` — tell "request not processed" from "answer lost after commit" — cannot be
    met inside this app: the information does not exist on the client. The client-side half is
    already as good as it gets: an attempt that never reached the backend recovers on the next try
    because `unavailable` keeps the session, and a lost answer costs exactly one login. Closing the
    remaining gap needs a backend grace window (accept the previous refresh token for a few seconds)
    or an idempotency key on `POST /auth/refresh`; that is a change to the service, not to this app,
    and it is recorded here as the follow-up.

L8. Contract adopted (human, verbatim: "hay un nuevo contrato de la api para la autenticación, sobre
    todo refresh, luego la ventana de gracia son +30 días cada vez que se refresca"). `docs/api/auth-openapi.yaml`
    was replaced by the supplied `auth-openapi_2.yaml` and the client types regenerated with the
    existing `api:types` script.

L9. Evidence (semantic diff of the two contracts). `RefreshTokenRequest` loses `token` and declares
    `refreshToken`, `userAgent` and `ipAddress` as optional; the operation's request body becomes
    optional. `AuthResponse` is unchanged — it still carries no refresh-token expiry. The two answer
    media types narrow from `*/*` to `application/json`. Every other difference between the files is
    the order of the paths.

L10. Decision (agent, technical). The rotation no longer depends on the access token, so the 30-day
    access cookie from L7 exists for no reason and goes back to the lifetime of the token it carries.
    The refresh cookie keeps sliding: `sessionCookies` rewrites it with a 30-day `maxAge` on every
    rotation, which is the +30-day window per refresh the owner described. Because `AuthResponse`
    has no refresh-expiry field, that window stays a client constant and the contract cannot be the
    source of truth for it.

L11. Evidence (verification under the new contract, against a stub that refuses an undeclared
    `token` field). A valid answer lands on `/es/dashboard` with a fresh session; the state that
    used to force a login — refresh token present, access cookie already gone — now rotates and
    continues, which is the owner's report fixed at the contract level. 400 and 401 end the session
    with every cookie expired; 429, 500 and an unreadable 200 keep it with only the attempt marker.
    The backend received `{refreshToken, userAgent, ipAddress}` in every call.

L12. Slice note: the regenerated `schema.d.ts` is 863 changed lines of mechanical declarations in a
    new order. The reviewable unit is the vendored yaml plus the two files of `src/lib/auth`; read
    the `.d.ts` diff as generated output, not as authored change.

L13. Outcome (native review of the contract adoption, lineage `review-1bba410e9df69460`). The two
    lenses completed, but the provider refuter exceeded its 120 s stream-idle bound and no result was
    admitted; the follow-up STATUS call then timed out reading the native inventory. Nothing was
    mutated and the candidate carries no receipt. This is a provider failure, not a finding: the
    guidance forbids relaunching that slot unchanged, so it stays open for a re-run when the provider
    is healthy.
    The independent verification of the same range passed every section with no blockers: the request
    matches `RefreshTokenRequest` field for field, the state that used to force a login now rotates,
    nothing else reads the access-token cookie, every rotation path rewrites the refresh cookie with a
    fresh 30-day lifetime, and the regenerated types changed no other request shape. Two advisories
    remain: the `expiresAt === 0` branch still gives the access cookie 30 days (baseline behaviour),
    and an `unavailable` rotation defers a retry for 60 s by design.
