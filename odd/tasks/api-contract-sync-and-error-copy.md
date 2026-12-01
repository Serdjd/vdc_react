# Feature: sync the API contract and give failures their own copy

Goal: the vendored OpenAPI matches what the backend publishes, the generated types compile against it,
and a rejected write tells the user *why* (no permission, invalid data, gone) instead of one generic
line.

## Specs

S1. Human request, verbatim: "se ha actualizado, verifica que ha cambiado" and then "adelante con
    todos los puntos" — the backend published a new contract and the three follow-ups were approved:
    vendor it, regenerate the types, clean the dead aliases, map the failures.

S2. `docs/api/auth-openapi.yaml` is the backend's live `GET /v3/api-docs.yaml` verbatim, and
    `src/lib/api/schema.d.ts` is regenerated from it with `pnpm api:types`. Aliases in
    `src/lib/api/types.ts` that point at schemas the contract no longer has are removed, and the
    project typechecks afterwards.

S3. A failed request is classified by status alone: `400`/`422` → invalid, `403` → forbidden, `404` →
    not found, anything else → the existing generic backend failure. A `403` never triggers the
    one-shot token rotation (only a real `401`, or the expired-token `403` the client already
    recognises, does).

S4. The three Server Actions keep their current codes and add the three new ones, which already exist
    as copy in both languages under `dashboard.forms.errors` and `dashboard.settings.errors`:
    `forbidden`, `invalid`, `notFound`. The message shown as `detail` prefers the `ProblemDetail.detail`
    the backend now returns, then `title`, then the older `message`/`error` fields.

S5. The classifier is pure and pinned by a test, so the mapping cannot drift silently.

## Tasks

- T1 (S2) Vendor the live spec, regenerate the types, drop the six dead aliases.
- T2 (S3, S4, S5) Classifier in `src/lib/api/errors.ts`, actions mapped to the new codes, pure test.
- T3 Verify: `pnpm test`, `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, and one real request per
  failure kind against the running backend.

## Log

L1 (verbatim, human): the two messages quoted in S1.

L2 (evidence): the repo copy had only lost its trailing newline; the live document differs in
`info.title` ("Inventory API"), `servers`, the `bearerAuth` scheme with global `security`, 54
operations gaining `400/401/403/404` with `problem+json` → `ProblemDetail`, and 11 leaked entity
schemas replaced by 4 (46 → 39 schemas). `PUT /items/{id}` now answers 401 without a token, 400 for an
unreadable body and 200 for a valid one; the authorization failure reported earlier is gone and an
item's `tagIds` round trip persists.

L3 (T2, done): `failureCodeFor` in `src/lib/api/errors.ts` maps 400/422 → `invalid`, 403 →
`forbidden`, 404 → `notFound`, anything else (or a non-`ApiError`) → `backend`; `isAuthenticationFailure`
kept its behaviour (401, plus the expired-token 403), so a plain 403 never rotates the token. The
explanation order is now `detail` → `title` → `message` → `error` → `description`, which is what makes
the new `ProblemDetail` readable. The three actions call `failure(failureCodeFor(error), error.message)`
and keep every specific code. Nine tests pin the table and the two rotation behaviours (RED: six failing
before the classifier; GREEN: nine passing).

L4 (T3, verified): `pnpm test` 37/37 in 7 files, `pnpm lint` (100 files), `pnpm exec tsc --noEmit` and
`pnpm build` green. Real backend, three failure kinds: no token → `401` `detail: "Authentication is
required"`; unreadable body → `400` `detail: "JSON parse error: Cannot map null into type long…"`;
`PUT /items/999999` and `PUT /tags/999999` → `404` `detail: "Item with id 999999 not found"` /
`"Tag with id 999999 not found"`, both with `title` and `description`. No data was changed: the 404
requests carry a nonexistent id and the earlier 200 round trip on item 4 was restored to `tags []`.
A `403` could not be produced with this account, which is authorised for the operations tried; the
`forbidden` branch is covered by the unit test, not by a live request.

L5 (correction): the copy I had added for `dashboard.settings.errors.invalid` and `.notFound` used
voseo ("revisá", "Recargá") while `AGENTS.md` requires Spain tuteo. Rewritten to "revisa" and
"Recarga"; the rest of the added copy was already tuteo.
