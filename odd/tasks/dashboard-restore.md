# Feature: dashboard restore + backend wiring

Goal: bring back the `/[lng]/dashboard` tree that commit `394f441` deleted (overview, inventory,
item detail, members, member detail, settings) and serve it from the real backend — reads on the
server render, writes through server actions — instead of the in-memory Zustand store it was
written against.

## Specs

S1. Human request, verbatim: "en algún momento, hemos eliminado la ruta de dashboard que contenía
    inventory, members y settins, hay que recuperarlo e incluir las funcionalidades del backend".

S2. The restored tree is `/[lng]/dashboard` (overview), `/[lng]/dashboard/inventory`,
    `/[lng]/dashboard/inventory/[id]`, `/[lng]/dashboard/members`,
    `/[lng]/dashboard/members/[id]` and `/[lng]/dashboard/settings`, all under one layout that
    renders the sidebar with the four entries the human named: "Sidebar: Overview / Inventario /
    Miembros / Ajustes". `/[lng]/home` stops being a page and redirects to `/[lng]/dashboard`, and
    a visitor without the session cookie is sent to `/[lng]/login` from any dashboard route.

S3. Scope of the wiring, human choice: "Todo: lecturas y mutaciones" — "Listados, filtros, detalle
    con historial, crear/editar ítem, asignar y devolver, cambiar estado/ubicación, crear/editar
    miembro", delivered as the four review slices the choice named: lecturas, mutaciones de ítems,
    mutaciones de personas, ajustes.

S4. Settings is the backend's catalogs, human choice: "Cada tarjeta del Ajustes viejo se convierte
    en un catálogo del backend: crear, renombrar, desactivar. Nada de opciones inventadas" —
    locations, statuses, tags, categories (`INSTRUMENT` | `UNIFORM`), played instrument types and
    groups, listed through the `/admin/*` variants so a deactivated entry stays visible and can be
    reactivated. The API exposes no hard delete, so "desactivar" is the removal the UI offers.

S5. No mock data returns: `src/store/inventoryStore.ts`, its `MOCK_ITEMS` / `MOCK_MEMBERS` arrays and
    the free-text "custom option" model (`customLocations`, `customStatuses`, `customCategories`,
    `customSections` and their `removedDefaults` counterparts) do not come back. Every value on
    screen comes from the API, and when the backend does not answer the page shows the existing
    unavailable state instead of inventing rows.

S6. Reads run during the server render with `{ mayRotateSession: false, timeoutMs }`, so no render
    ever rotates the session; a rejected session hands the browser to `/api/auth/refresh` once
    (the convention `src/app/[lng]/home/page.tsx` already follows). Writes run in Server Actions,
    where cookie writes are allowed.

S7. The restored tree's copy goes through i18next (`dashboard` keys merged into the `auth` bundle)
    in both `en` and `es`. The deleted components hardcoded Spanish; that debt does not return.

S8. The theme tokens the restored components use — `base`, `surface`, `raised`, `border`, `primary`,
    `muted`, `blue`, `yellow`, `success`, `danger` — exist in `src/app/globals.css` `@theme`, as
    AGENTS.md already documents. They were missing from the reconciled tree, so the recovered
    markup would otherwise render unstyled.

## Tasks

| ID | Covers | Route | Commit |
| --- | --- | --- | --- |
| T1 | S2, S3, S6 — session options on every read the tree needs | inline | 265018a |
| T2 | S2, S8 — tokens, layout, sidebar shell, routes, `/home` redirect, proxy guard | inline | 8ac18de |
| T3 | S2, S3, S5 — overview from the real summary | inline | 8ac18de |
| T4 | S3 — inventory list: search, family/status/category filters | inline | d34a23d |
| T5 | S3 — item detail: fields, holder, history | inline | 4ac8da2 |
| T6 | S3 — members list: search, group filter, assigned counts | inline | 60351c6 |
| T7 | S3 — member detail: profile, tags, played types, held items | inline | 60351c6 |
| T8 | S4 — settings: six catalogs with create/rename/deactivate | worker + inline | fe0b897 |
| T9 | S3, S6 — item mutations as server actions and their forms | worker + inline | 4114a47 |
| T10 | S3, S6 — person mutations as server actions and their forms | worker + inline | 4114a47 |
| T11 | S7, all — copy, AGENTS.md drift, verification | inline | (docs commit) |

Slice boundaries, recorded because several commits exceed the ~400 authored changed lines the
workflow asks for: `8ac18de` (1 219 lines with `odd/tasks/dashboard-restore.md`, the token block,
the shell, the overview and the routing change) is one unit because a route frame cannot land in
pieces that still build, and the deletion of `DashBoard.tsx` counts as authored lines; `4114a47`
(≈700 lines with the two actions and four components) is one unit because both actions share the
same form pattern and the same i18n file, so splitting it would have produced two commits that
conflict on the same files. Delivery shape for review: one PR with these commits as the slices, or
chained PRs if the reviewer prefers the frame / reads / settings / writes split.

## Log

L1. Human, verbatim: "en algún momento, hemos eliminado la ruta de dashboard que contenía inventory,
    members y settins, hay que recuperarlo e incluir las funcionalidades del backend".

L2. The removal is commit `394f441` "chore(dashboard): remove the dashboard this branch replaced":
    7 page files under `src/app/[lng]/dashboard/**`, 8 components (`DashboardShell`, `Sidebar`,
    `Inventory`, `ItemDetail`, `Members`, `MemberDetail`, `Overview`, `Settings`, 2 385 lines
    together), `src/store/inventoryStore.ts` (352 lines with `MOCK_ITEMS` / `MOCK_MEMBERS`) and the
    two auth helpers nothing used any more. The pages were one-line wrappers; the components were
    all client components reading the Zustand store, so neither the props nor the data shapes
    survive: the store's `Item` (`serialCode`, nested `assignments[]`, free-text `location` /
    `status` / `category`) is not the API's `InventoryItemResponse` (flat, `itemType`, `categoryId`,
    `statusId`, `locationId`, `assignedTo`).

L3. Human choice (roteado prompt), routes: "Recuperar /dashboard/* y redirigir /home" — the six
    routes above, `/home` becomes a redirect, sidebar keeps the four entries.

L4. Human choice, scope: "Todo: lecturas y mutaciones", in the four slices the option named.

L5. Human choice, settings: "Catálogos reales con CRUD" mapped to `/locations`, `/statuses`,
    `/tags`, `/categories`, `/played-instrument-types`, `/groups`, using the `/admin/*` readers so
    deactivated entries are visible.

L6. Evidence (before any write). Only `items()` and `people()` accept `SessionOptions` today; every
    other read the tree needs (`item`, `itemHistory`, `person`, `categories`, `allCategories`,
    `groups`, `allGroups`, the four catalog lists, `allEntries`) takes no options, so it cannot be
    made render-safe and would rotate the session during a render. A grep over `src` confirms no
    module outside `src/lib/api` calls any of them, so adding an optional parameter is additive.

L7. Evidence: `src/app/globals.css` `@theme` defines only `--color-yellow` plus
    `background`/`foreground`; `bg-surface`, `text-primary`, `bg-raised`, `border-border`,
    `text-muted`, `bg-blue` used by the deleted components generate no CSS today. AGENTS.md already
    documents those tokens as the intended palette, so T2 adds them with the values the live shell
    (`DashBoard.tsx`: `#101922`, `#0F172A`, `#1E293B`, `#94A3B8`, `#137FEC`, `#d4a84e`) already
    hardcodes, and the two shells end up consistent.

L8. Decision (agent, technical): the assignment "date" and the item `assignedAt` are `Instant`
    objects that the spec types as an empty object, so every timestamp goes through the existing
    `instantMillis` / `instantIso` helpers instead of `new Date(value)`.

L9. Decision (agent, technical): client components import types from `@/lib/api/types`, never from
    `@/lib/api`, because the index re-exports the server-only fetch layer.

L10. Evidence (T8): `src/lib/api/index.ts` re-exported `allEntries` and `catalogsApi` from the catalog
    module but not `locations`, `statuses`, `tags` or `playedInstrumentTypes`, and `SessionOptions`
    was not re-exported from the client either, so the settings reader could not build. Both
    re-exports were added; nothing imported them before.

L11. Decision (agent, technical): the page colour token is `canvas`, not the `base` AGENTS.md
    documented, because `--color-base` collides with Tailwind's `text-base` font size, which
    `DashBoard.tsx:78` and `Input.tsx:34` already use as a size. Checked in the compiled CSS: the
    tokens emit and `.text-base` still resolves to `font-size`.

L12. Limitation (recorded, not hidden): a non-numeric detail id renders the not-found page with
    status `200`, because the root layout streams inside a `Suspense` boundary and the status is
    already sent when the guard runs. Changing the global layout is outside this feature.

L13. Decision (agent, technical): `ItemUpdateRequest` replaces the tag list on `PUT /items/{id}`, so
    the first version of the edit form would have silently dropped an item's tags. The view model
    now carries `tagIds` alongside the names, the edit form posts them as hidden fields, and the
    round trip was checked on the wire: the rendered form carried `tagIds=1` and the backend
    received `"tagIds":[1]`.

L14. Limitation (contract, not code): an item exposes its holder as a name (`assignedTo`) and there
    is no "items of this person" endpoint, so a member's held items are the rows whose holder name
    matches, ignoring case and blanks. Two members with the same name cannot be told apart.

L15. Evidence (T8, T9, T10 verification). Reads were checked on a fresh build with `BACKEND_URL`
    pointed at a stub: the six dashboard routes rendered the fixture items, members and catalogs in
    both languages, and `/es/dashboard/inventory/abc` rendered the not-found page. Writes were
    checked against a recording stub: each of the nine operations replayed from its own rendered
    form produced exactly one backend write with the expected method, path and body, a rejected
    submission rendered its message with no backend call, and the twenty-one settings forms each
    produced their own single write.

L16. Evidence (independent verification, before the native review). A separate `gentle-ai-verify`
    pass over the write unit found seven defects; five were real data-safety bugs and were fixed in
    `64e509e`: a member edit erased tags and played types the form could not render, an item whose
    category had been deactivated could not keep it, brand/size were posted as null for the other
    family, returning an item guessed between members sharing a name, and one copy key was missing.
    The one reproduced on the wire: with the tag catalog answering 404 the member form rendered no
    tag checkboxes, and the save still sent `"tagIds":[1]` read back from the record.

L17. Outcome (native review, lineage `review-281718fc3b06af23`, candidate `5874c2b..HEAD`). Four
    lenses plus one refuter ran against the corrected candidate tree. The authority ended in state
    `escalated`, cause `unknown_causality`, with findings `R3-002` and
    `R4-admin-fallback-drops-inactive-associations` escalated, and `R1-001`, `R2-001`, `R3-001` and
    `R4-member-create-drops-selections` corroborated by the refuter. An escalated authority cannot
    approve, so this candidate carries no receipt. The facade exposes the finding identifiers and
    refuter outcomes but not the reviewers' claim text, so no claim is transcribed here. The
    follow-up `intended-untracked` selection binding was rejected as stale after the escalation and
    the lineage cannot be advanced by resending it: a further round needs the human's decision.

L18. Residual gap, known and not hidden: when the backend does not expose `/admin/catalogs/*` and
    the active-only fallback is used, a record that points at a deactivated entry can still lose it
    on save. The fix would merge the record's current associations into the option list at page
    level, which the pages can do because they read the record anyway. Not done in this feature.

L19. Fix (T13, human: "implementa el fix que propones, pasamos de la revisión nativa esta vez").
    Closed the residual gap L18: the item and member detail pages now hand the record's current
    associations to the option readers (`itemFormOptions(next, keep)` and
    `memberFormOptions(next, keep)`), which merge any entry the catalog did not return as a
    marked-inactive option. The kept entries stay visible and selectable, so a save can no longer
    replace a deactivated association, and a create form never sees them because a new record has
    nothing to keep. `ItemDetailView` and `MemberRow` carry the ids the merge needs
    (`categoryRef`, `statusRef`, `locationRef`, `tagRefs`, `playedRefs`).
    Two details the implementation had to get right: the merged category carries its family, or the
    item form's family filter drops it; and `withKept` spreads the whole reference, not just id and
    label.
    Verified on the wire with a backend that exposes no `/admin/*` reader and whose public catalogs
    list only entries the records do NOT point at: the item form offered `Clarinete · Inactiva` and
    `Depósito · Inactiva` selected, the status form offered `En revisión · Inactiva` selected, the
    member form rendered the `madera` and `Clarinete` checkboxes checked and marked inactive, and
    the save recorded `PUT /people/1 {... "tagIds":[1], "playedInstrumentTypeIds":[1]}`. The normal
    path (admin readers present) still renders all seven routes with 200. Native review skipped for
    this candidate by explicit human decision.
