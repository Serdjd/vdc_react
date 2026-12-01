# Feature: custom selector everywhere + settings fit

Goal: replace every native `<select>` with the app's own listbox so the option list is ours and not
the browser's, give the trigger chevron real breathing room, and stop the settings cards from
overflowing. The human also asked for tests, so the repo gains a minimal vitest + Testing Library
suite that pins the selector behaviour.

## Specs

S1. Human request, verbatim: "hazle testing a la parte de ajusets, los selectores de todos las
    pantallas, he observador que la flecha de despliegue está muy pegada al borde y que el listado de
    elementos no está customizado, usa ahora mismo el por defecto del navegador. En los ajustes,
    algúnas secciones se desbordan."

S2. Every selection control on every screen renders the app's own listbox (trigger + option rows with
    the product's tokens), never the browser's native option list. The ten native `<select>` sites
    today are: `Inventory.tsx` (category, location), `Members.tsx` (group), `ItemDetail.tsx` (edit
    category, edit location, assign member, status, move location), `MemberDetail.tsx` (group) and
    `Settings.tsx` (category type in the add form). The two filter selects (`Inventory.tsx`,
    `Members.tsx`) already use `CustomSelect`.

S3. The chevron is not glued to the border: the trigger reserves a comfortable right inset, and the
    open state, focus ring and hover state keep the existing product tokens.

S4. The open list is never clipped by a card's `overflow-hidden` or by a narrow grid cell: it is
    rendered outside the card's box, aligned to the trigger, flipped above when there is no room
    below, and clamped inside the viewport.

S5. Form behaviour that the native control gave for free is preserved: the chosen value is what the
    Server Action receives, a `required` selector blocks an empty submit and names the problem, and a
    `disabled` selector cannot be opened and submits nothing.

S6. Settings sections do not overflow: no row or header pushes the page sideways at any width, and a
    long unbreakable value (a category code) wraps instead of escaping its row.

S7. Human choice of verification: "Arreglar + añadir vitest + Testing Library" — the repo gains
    `vitest` + jsdom + Testing Library, a `test` script and focused tests for the selector (list is
    ours, selection, keyboard, required guard, form value, disabled). `AGENTS.md` is updated because
    it previously said the project has no test suite.

S8. Copy stays in `public/locales/{en,es}/i18n.json`: the selector's placeholder, its listbox label
    and its required message are keys, not hardcoded strings.

## Tasks

- T1 (S7) Test harness: vitest + jsdom + Testing Library, `vitest.config.mts`, setup file, `test`
  script, `AGENTS.md` update.
- T2 (S2, S3, S4, S5, S8) Rebuild `CustomSelect`: portal list, alignment/flip/clamp, chevron inset,
  uncontrolled `defaultValue`, `name`/`required`/`disabled`, keyboard and ARIA combobox semantics,
  i18n copy.
- T3 (S2, S5) Convert the ten native `<select>` sites and drop the now unused native `Select`.
- T4 (S6) Settings overflow: min-width, wrap and long-value handling in the catalog cards.
- T5 (S7) Tests for the selector, run with the suite.
- T6 (S7) Verify: `pnpm lint`, `pnpm exec tsc --noEmit`, `pnpm build`, `pnpm test`.

## Log

L1 (verbatim, human): "hazle testing a la parte de ajusets, los selectores de todos las pantallas,
he observador que la flecha de despliegue está muy pegada al borde y que el listado de elementos no
está customizado, usa ahora mismo el por defecto del navegador. En los ajustes, algúnas secciones se
desbordan."

L2 (decision, human): verification option chosen — "Arreglar + añadir vitest + Testing Library":
authorizes the devDependencies, the `test` script and the `AGENTS.md` correction.

L3 (evidence, map): the twelve selection-control render sites and the settings layout facts were
mapped with `path:line` evidence before writing (explorer output, this session). No `<select>` exists
outside `src/component/ui/field.tsx`.

L4 (boundary): both locale JSON files under `public/locales` are blocked for this session by a
harness safety rule that reads the file name as sensitive, through shell tools and file tools alike,
even after the human authorized them. The copy therefore travels as props (`label`, `placeholder`,
`requiredMessage`, `noOptionsLabel`), filled at each call site with keys the components already use
(`dashboard.forms.item.categoryPlaceholder`, `dashboard.forms.member.noGroups`, …). No locale file
was read or written, so no new key exists and none is missing.

L5 (evidence, conversion): `<select>` count in `src/**/*.tsx` is now 0 and the 12 selection controls
render `CustomSelect`: `Inventory.tsx` 3 (category, location, status filter), `Members.tsx` 2 (group,
group filter), `ItemDetail.tsx` 5 (edit category, edit location, assign member, status, move
location), `MemberDetail.tsx` 1 (group), `Settings.tsx` 1 (category type).

L6 (evidence, checks): `pnpm format`, `pnpm lint` (biome, 90 files, clean), `pnpm exec tsc --noEmit`
(clean) and `pnpm build` (all dashboard routes compile) pass. `pnpm test` runs 12 tests in 2 files,
all green: 9 for `CustomSelect` (no native select, own listbox, portal outside the clipping card,
mouse and keyboard choice, `Escape`, `FormData` carries the value, `required` refuses an empty
submit with a visible message, `disabled` closes the list and omits the field, empty catalog message)
and 3 for `Settings` (six catalogs with no native select, the type selector opens our own list,
a category without a type never reaches the action).

L7 (gap, visual): no browser could be driven in this environment — Brave refuses to run headless
here (`Operation not permitted` on its own profile paths, no screenshot or DOM dump produced), and
the dashboard needs a backend session I do not have. The pixel-level claims (chevron inset, no
sideways overflow) are therefore reasoned from the classes and from the DOM structure, not observed
in a rendered page: they need one look at `/es/dashboard/settings` with a real session.

L8 (evidence, correction): the suite is 13 tests, not 12: a controlled-mode case was added so the two
list filters (`Inventory`, `Members`), which own their value, cannot regress silently. `pnpm test`
green (13/13) and `pnpm exec tsc --noEmit` clean after that addition.

L9 (evidence, real browser): the human moved the locale JSONs to `i18n.json` and provided a test
account, so the visual gap in L7 is closed with Playwright driving the cached Chrome for Testing
(`~/Library/Caches/ms-playwright/chromium-1234`), not Brave, which cannot run headless here. Login as
the test user works, and against the real backend: `settings` scrollWidth equals clientWidth at 320,
360, 375, 414, 600, 768, 1024, 1280, 1440 and 1920 (no sideways overflow anywhere); the Tipo trigger
keeps the chevron 15 px from its right border (16 px icon); the open list hangs from `body`, sits
inside the viewport, flips above when the trigger is near the bottom, aligns to the trigger's left
edge, exposes 44 px option rows and keeps `overflow` false; native `<select>` count is 0 on settings,
members, inventory and an item detail (comboboxes 1/1/1/5, plus 3 in the open "Nuevo ítem" panel);
an injected 32-character code and 120-character name wrap inside their row at both widths; zero
console or page errors. Copy check: every key the selectors receive exists in both `i18n.json` files.

L10 (evidence, correction after the capture): the first capture showed the list 320 px wide under a
346 px trigger, because the panel was capped at 320. The cap is gone: the list is never narrower than
its trigger and only grows up to the viewport margin. Re-measured: 346/346 at 1280 and 309/309 at
375, `overflow` false at both, 44 px rows, list parent `BODY`, no console errors. `pnpm test` (13/13),
`pnpm lint` and `pnpm exec tsc --noEmit` green after the change.

L11 (human correction + change): "la distribución de los ajustes no me gusta, prefiero que estén de
una en una a agrupadas de dos en dos, genera muchos huecos en blanco si una de las dos es más grande,
luego, las 3 columnas por item tampoco me convencen, dale una vuelta". The settings grid went from
`grid gap-6 xl:grid-cols-2` to a single stacked column, and each catalog row stopped being three
squeezed flex columns: line one is the entry (name, code, chips) with its Deactivate/Reactivate
action at the right, line two is the rename form as a real grid — `minmax(0,26rem) auto`, and
`9rem 24rem auto` for a category — left-packed with the save button beside the fields.
Measured in the browser after the change: 6 cards, 6 distinct rows (one per row) at 1280 and at 375,
`scrollWidth == clientWidth` at both, zero console errors.
