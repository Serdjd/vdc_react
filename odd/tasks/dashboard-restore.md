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
| T1 | S2, S3, S6 — session options on every read the tree needs | inline | |
| T2 | S2, S8 — tokens, layout, sidebar shell, routes, `/home` redirect, proxy guard | inline | |
| T3 | S2, S3, S5 — overview from the real summary | inline | |
| T4 | S3 — inventory list: search, family/status/category filters | inline | |
| T5 | S3 — item detail: fields, holder, history | inline | |
| T6 | S3 — members list: search, group filter, assigned counts | inline | |
| T7 | S3 — member detail: profile, tags, played types, held items | inline | |
| T8 | S4 — settings: six catalogs with create/rename/deactivate | inline | |
| T9 | S3, S6 — item mutations as server actions and their forms | inline | |
| T10 | S3, S6 — person mutations as server actions and their forms | inline | |
| T11 | S7, all — copy, AGENTS.md drift, verification | inline | |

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
