# Feature: view-first screens with inline edit and editable tags

Goal: every editable screen opens in read mode; an Edit button reveals the fields; tags stop being
noise in read mode and become removable chips plus a picker in edit mode. Settings gets the same
disclosure first, then the item and member detail pages.

## Specs

S1. Human request, verbatim (first turn): "si, pasamos a un botón de editar, vamos a aplicar la misma
    lógica cuando termines con esto también para las páginas de miembros e items. Además para estás
    últimas, que no aparezcan las etiqutas como chips en el modo de visualización que será el modo
    por defecto, luego en el modo de edición, tendría que aparecer una forma de añadir nuevas
    etiquetas y para quitar las que ya tiene, que aparezca una x dentro del chip que te permita
    quitarlo".

S2. Settings: a catalog row shows its name, chips and its Deactivate/Reactivate action plus an Edit
    button. The rename form is hidden until Edit is pressed; Edit, Save and Cancel are the only ways
    in and out, and Cancel leaves the stored name untouched.

S3. Items and members: every detail card opens read-only and shows an Edit button; the fields of that
    card appear only in edit mode, with Save and Cancel. No form is permanently visible on the page.

S4. Read mode does not show tags at all — neither as chips nor as a text row. Tags appear only in
    edit mode, where they can be added and removed.

S5. Edit mode renders the current tags as chips, each with an ✕ that removes it from the pending
    selection, and a picker limited to the tag catalog so a tag can be added. Choosing a tag that is
    already there is impossible, and removing one marks it to be removed on save.

S6. Human decision on tag creation: "Elegir del catálogo existente" — a new tag is never created from
    an item or a member; creating and deactivating tags stays in Settings.

S7. Saving keeps the existing server contracts: the same Server Actions and endpoints, with
    `tagIds` sent exactly as they do today, and no new backend endpoint.

S9. Human request, verbatim: "hay que quitar las checkbox de todo lo que venga de etiquetas, por
    ejemplo los instrumentos que toca también deberá usar tageditor, el check de federado, se puede
    quedar perfectamente." Every multi-value catalog field — tags and played instrument types, in the
    member create panel and in the member edit card — is a `TagEditor`; a boolean flag that is not a
    catalog value (`federated`) stays a checkbox.

S10. Human request, verbatim: "Luego para lsa páginas de carga, haz algo usando el logo de la banda
    (https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQjtp1_nMTP4VLH5MyrITLZhDt__zsRjWTnXBJdI2sqCM3g6y1n4MYivd0&s=10)".
    The waiting states are branded with the band crest, vendored into the repo (no hotlink to the
    third-party thumbnail): the route-level loading screens for `[lng]` and for the dashboard tree,
    and the root layout's own suspense fallback that used to read "Loading..." in plain text.

S8. Copy stays in `public/locales/{en,es}/i18n.json` and no existing key is repurposed: the new
    controls reuse `editar`/`guardar`/`cancelar`/`quitar`-style keys where they already exist and add
    only what is missing.

## Tasks

- T1 (S1) Facts before code: what `item-action`/`member-action` accept for `tagIds`, how tags are
  rendered today, and the card structure of both detail pages.
- T2 (S2) Settings: Edit button per row, hidden rename form, Save/Cancel.
- T3 (S4) Item and member read mode: tags out of the chip list.
- T4 (S3) Item detail: every card read-first with Edit/Save/Cancel.
- T5 (S3) Member detail: same.
- T6 (S5, S6) Tag editor: chips with ✕, picker from the tag catalog, wired to the existing save.
- T7 (S7) Contracts unchanged: `tagIds` travels as today, no new endpoint.
- T8 (S8) Copy: keys for Edit/Cancel/Remove/Add a tag in both languages.
- T9 Verify: `pnpm test` (extend the suite for the new disclosure and tag editor), `pnpm lint`,
  `pnpm exec tsc --noEmit`, `pnpm build`, and a real-browser pass at 1280 and 375.

- T10 (S9) Unify every multi-value catalog field on `TagEditor` and delete the checkbox component.
- T11 (S10) Brand the waiting states with the vendored crest.
- T12 Verify the last two units in a real browser and close the docs.

## Log

L1 (verbatim, human): the request quoted in S1.

L2 (decision, human): tag creation choice — "Elegir del catálogo existente" (value `catalog-picker`):
the tag picker offers only catalog entries; creating a tag stays in Settings.

L3 (context): follows `odd/tasks/custom-select-and-settings-fit.md` (L11: settings now stack one card
per row, and rows were re-laid out so the rename form sits under the entry).

## Contract: the tag editor (T6)

`src/component/ui/TagEditor.tsx`, client component, no copy inside (the caller passes it):

```tsx
export interface TagChoice { id: number; name: string }

export default function TagEditor({
  name = "tagIds",        // form field: one hidden input per selected id
  label,                  // visible label above the control
  addLabel,               // placeholder of the picker
  removeLabel,            // (name: string) => string, accessible name of the ✕
  emptyCatalogLabel,      // shown instead of the picker when `options` is empty
  options,                // TagChoice[]: the tag catalog
  defaultSelected,        // number[]: ids already attached
  sectionMarker,          // optional { name: string }: extra hidden input (see T7)
}: {
  name?: string;
  label: string;
  addLabel: string;
  removeLabel: (name: string) => string;
  emptyCatalogLabel: string;
  options: TagChoice[];
  defaultSelected: number[];
  sectionMarker?: { name: string };
})
```

Behaviour: the selected ids are local state seeded from `defaultSelected`; each one renders a chip
(`Tag`) with an ✕ button whose accessible name is `removeLabel(tagName)`; removing drops the chip and
its hidden input; the picker is `CustomSelect` over the catalog entries that are not selected, and
choosing one appends it and leaves the picker on its placeholder. Submitting the form yields exactly
the current selection as repeated `name` fields — the shape `item-action.ts` and `member-action.ts`
already read.

## Units

U2 (T6): `src/component/ui/TagEditor.tsx` + `TagEditor.test.tsx`.
U3 (T4, T7): `ItemDetail.tsx` read-first cards, tags out of read mode, `TagEditor` in the update form,
and the item reader/page extended so the detail receives the tag catalog.
U4 (T5, T7): `MemberDetail.tsx` read-first card, tags out of read mode, `TagEditor` replacing the tag
`Checkboxes`, merging `member.tagRefs` into the options so an attached tag survives even when the
active catalog omits it, and keeping the `tagSection` marker.

L4 (U2, done): `src/component/ui/TagEditor.tsx` + 6 tests. Chips render through `Tag` with a real
`<button type="button">` inside, 24x24 (WCAG 2.5.8 minimum), `aria-label={removeLabel(tagName)}`; one
hidden field per selected id, the optional section marker, and a `CustomSelect` picker that offers
only the catalog entries not yet selected and stays on its placeholder after adding.

L5 (U4, done): `MemberDetail.tsx` opens read-only (one `useState`), the tags row is gone from the
description list, and the tag `Checkboxes` are replaced by `TagEditor` seeded from `member.tagRefs`
with the catalog union deduplicated by id. A correction after the worker finished: the union now
labels each choice with `optionLabel(option, "· Inactiva")`, so a deactivated tag keeps its suffix in
the chip and in the picker.

L6 (U3, done): `ItemDetail.tsx` opens read-first with one disclosure per form card (three `useState`),
the tags row left the description list and the hidden `tagIds` + `tagsReadOnly` note gave way to
`TagEditor`. The plumbing: `ItemFormOptions.tags`, `ItemDetailView.tagRefs`, `itemFormOptions` reading
the tag catalog through the same `withKept` merge the member form uses, `itemDetail` mapping the
record's tags to refs, and the page passing them down.

L7 (checks): `pnpm test` 26 tests in 5 files, `pnpm lint` (94 files), `pnpm exec tsc --noEmit` and
`pnpm build` all green. Real browser at 1280 and 375: settings and both detail pages have
`scrollWidth == clientWidth`, zero console/page errors, zero native `<select>`; the read mode of an
item and a member has no `role="option"`, no hidden `tagIds` and no tag label in the DOM; the edit
mode shows one chip per attached tag with its hidden id, the picker offers only the free catalog
entries, the ✕ box measures 24x24 and `tagSection` still travels for members.

L8 (corrections after the browser pass): (a) the ✕ was 24 px inside a 22.5 px chip, so the chip got
`min-h-6`; (b) the settings disclosure was a button that unmounted on click, leaving no
`aria-expanded="true"` anywhere — it is now one button that flips between Renombrar and Cancelar with
`aria-expanded={editing}` and `aria-controls`. Both are covered by the suite; the pixel re-measure of
(a) could not be repeated because the dev server was stopped by the human, and restarting it is not
authorized.

L9 (blocker, not change-caused): saving an item change is rejected by the backend for the test
account — `PUT /items/4` with a valid body answers `HTTP 500 {"detail":"Access Denied"}`, and the UI
shows "El servidor rechazó el cambio." No file under `src/lib/api` is part of this diff. The tag round
trip on item 4 therefore stopped at save; the data was left exactly as found (item 4 tags `[]`,
item 16 tags `[5]`, member 3 tags `[3]`), and the member save was not attempted. Item tag persistence
and the member save path remain unverified end to end.

L10 (S9, done): `Members.tsx` and `MemberDetail.tsx` render tags and played instrument types through
`TagEditor` (the create panel without section markers, the edit card keeping `tagSection` and
`playedSection`), the played choices use the same catalog-plus-refs union as tags, and the `Checkboxes`
component and its `normalizeLabel` helper are deleted. The `federated` checkbox is untouched.

L11 (S10, done): the crest is vendored at `public/logo-banda.jpg` (447x447 JPEG; the `Dockerfile`
already copies `public/`), `BandLoader` draws it inside a spinning ring, `LoadingScreen` adds the
`<output>` status line with `dashboard.loading`, both `loading.tsx` segments use it, and the root
layout's `Suspense` fallback now shows the crest instead of a bare "Loading..." text.

L12 (T12, verified in a real browser on the human's own dev server): the settings disclosure reads
`aria-expanded` false → true → false across Renombrar/Cancelar and its `aria-controls` points at the
form that exists only while editing. Every chip is 24 px tall with a 24x24 ✕ fully inside it (item,
member tag and member played). The member create panel has exactly one checkbox (`federated`) and two
`TagEditor`s (`Etiquetas` 6 options, `Instrumentos que toca` 10); the edit card sends `tagIds=3`,
`tagSection=1`, `playedInstrumentTypeIds=4`, `playedSection=1`, and each picker excludes what is
already attached. Read mode of both detail pages: zero "Etiquetas", zero `input[name=tagIds]`, zero
options, zero checkboxes. The waiting state paints the vendored crest (`/_next/image?url=%2Flogo-banda`)
as an 80x80 medallion with `<output>` reading "Cargando…", with no horizontal overflow, at 1280 and 375.
No page overflows at either width, no native `<select>` anywhere, zero console or page errors.

L13 (correction found by the L12 pass): the item detail's assignment card was still an always-visible
form in read mode. It now follows the same rule as the rest: it reads "El ítem está en el depósito, sin
asignar." with an Editar button, and the member picker plus Asignar/Cancelar mount only on demand. The
return action, which is a single action rather than a set of fields, stays visible.
