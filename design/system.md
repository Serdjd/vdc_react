# Design system — vdc_react

Synced from the project sources on 2026-02-14. Read-only capture: no source file was edited.
Sources read: `src/app/globals.css`, `src/component/dashboard/Inventory.tsx`, `src/component/dashboard/ItemDetail.tsx`, `src/app/[lng]/login/page.tsx`.

This file describes the system **as it exists today**. It is the baseline, not an endorsement: the artboards under `design/vdc-rework/` propose token changes, and the deviations of the adopted direction are declared in "La dirección adoptada" below.

## Colors — dashboard tokens

| Token | Value |
| --- | --- |
| `--color-canvas` | `#101922` |
| `--color-surface` | `#0f172a` |
| `--color-raised` | `#1e293b` |
| `--color-border` | `#1e293b` |
| `--color-primary` | `#ffffff` |
| `--color-muted` | `#94a3b8` |
| `--color-blue` | `#137fec` |
| `--color-yellow` | `#d4a84e` |
| `--color-success` | `#22c55e` |
| `--color-danger` | `#ef4444` |

Source: `src/app/globals.css:31-40`.

## Colors — page and document

| Token | Value |
| --- | --- |
| `--background` | `#ffffff` |
| `--foreground` | `#171717` |
| `--background` (dark scheme) | `#0a0a0a` |
| `--foreground` (dark scheme) | `#ededed` |

Source: `src/app/globals.css:6-7`, `:47-48`. Applied to `body` at `:53-54`, so the document behind the dashboard shell is white while the shell paints `bg-canvas` (`src/component/dashboard/DashboardShell.tsx:24`).

## Colors — login, outside the token system

| Value | Where |
| --- | --- |
| `#2a4240` | page background, `src/app/[lng]/login/page.tsx:12` |
| `#1a2c2b` | card background, `src/app/[lng]/login/page.tsx:13` and input background, `src/component/login/Input.tsx:36` |
| `#137fec` | never used by the login tree |
| `white/50` | card border, `src/app/[lng]/login/page.tsx:13` |

The login tree is teal-green; the dashboard is navy-slate. These are two separate palettes with no shared token.

## Typography

| Token | Value |
| --- | --- |
| `--font-manrope` | `"Manrope", sans-serif` |
| `--font-inter-tight` | `"Inter Tight", sans-serif` |
| `--font-sans` | `var(--font-geist-sans)` (undefined) |
| `--font-mono` | `var(--font-geist-mono)` (undefined) |

Source: `src/app/globals.css:20-22`, `:41-42`. `html` applies `font-manrope` (`:12`); `font-inter-tight` has no class usage anywhere. Two Google Fonts `@import`s load overlapping families (`:1-2`). `font-mono` resolves to the user-agent monospace stack (`src/component/dashboard/Inventory.tsx:408`, `ItemDetail.tsx:173`, `MemberDetail.tsx:303`, `Settings.tsx:460`).

Observed scale (not a token): page title `text-2xl font-semibold`; section heading `text-sm`/`text-base`; label `text-xs uppercase tracking-wide`; body `text-sm`; login title `text-3xl/loose font-bold`.

## Spacing and radius

No spacing tokens: Tailwind's default scale is used directly (`gap-6`, `p-8`, `px-4 py-6 md:px-8 md:py-8` at `DashboardShell.tsx:68`).

| Radius | Usage |
| --- | --- |
| `rounded-xl` | form fields and cards (`FIELD_CLASS`, `src/component/dashboard/Inventory.tsx:31`) |
| `rounded-lg` | login card, login inputs, login tabs (`src/app/[lng]/login/page.tsx:13`, `src/component/login/Input.tsx:27`) |

## Shadows

`shadow-lg` on the login card (`src/app/[lng]/login/page.tsx:13`). No shadow tokens; the dashboard uses borders instead.

## Component rules observed

| Rule | Source |
| --- | --- |
| Field: `rounded-xl border border-border bg-raised px-3 py-2 text-sm text-primary placeholder:text-muted` plus a `ring-yellow/50` focus ring | `src/component/dashboard/Inventory.tsx:31` |
| The field class is copied verbatim in 5 files and is not shared | `Inventory.tsx:31`, `ItemDetail.tsx:23`, `Members.tsx:25`, `MemberDetail.tsx:22`, `Settings.tsx:27` |
| Label: `text-muted text-xs uppercase tracking-wide` | `ItemDetail.tsx:25`, copied in 4 files |
| Search inputs re-inline the field styles with `py-2.5`, diverging from `py-2` | `Inventory.tsx:358`, `Members.tsx:269` |
| Submit button: amber `bg-yellow` on dark, local to each view | `Inventory.tsx:58`, `Members.tsx:35`, `ItemDetail.tsx:50`, `MemberDetail.tsx:42`, danger variant `Settings.tsx:38` |
| Login button is also amber | `src/component/login/Button.tsx:12` |
| Selected / active navigation is a filled `bg-raised` row | `src/component/dashboard/Sidebar.tsx:38-70` |
| Only shared primitive: `src/component/ui/CustomSelect.tsx` | `src/component/ui/` |
| Lists are CSS grids with a forced minimum width (`min-w-[640px]`, `min-w-[720px]`, `min-w-[760px]`) inside `overflow-x-auto` | `Overview.tsx:139`, `Members.tsx:292`, `Inventory.tsx:382` |
| Breakpoint set in practice: `sm` 640, `md` 768 (the shell switches here), `lg` 1024, `xl` 1280 | `DashboardShell.tsx:27,30,68`, `Sidebar.tsx:86,94,106` |
| Mobile navigation: off-canvas drawer + overlay + hamburger, all `md:hidden` / `md:translate-x-0` | `Sidebar.tsx:86-106`, `DashboardShell.tsx:36` |

## La dirección adoptada

`design/vdc-rework/` holds only what we ship: the chosen direction, the registration flow and the locale board. Each artboard states its own palette and type scale in a token strip at the top of the file. The deviations from the tokens above are intentional and deliberate, never silent:

| Artboard | Palette strategy | Type strategy |
| --- | --- | --- |
| `04-papel-homogeneo.html` | One token family only: paper content (`#f7f5f0`), card navigation (`#ffffff`), green `#1f4a3d` for actions and the active location. No dark chrome anywhere | Editorial headline scale on paper (26–31) with uppercase micro-labels; every pair AA-checked (5.4–16.0) |
| `05-registro-multipaso.html` | Same family; the step indicator adds green for done and ochre for the current step | Same scale, one primary action per step |
| `06-locales-es-en.html` | Same family, rendered twice: es-ES and en | Same scale, sized for the longest string of the pair |

Three alternative directions were explored and discarded: a dark continuous console, a light board with thin rows, and an object grid with an inspector. Their files were deleted on the owner's instruction; their strategies and tradeoffs remain recorded in Engram under `vdc_react/design-paper-system`.

Additional declared neutrals, outside the token set on purpose: `#ffffff` (solid-button label text), `#000000` and `#3b3327` (box-shadow only). None of them paints a surface or carries text on its own.

Font families in every artboard are system stacks only, because artboards may not load remote fonts. In production the same roles map onto Manrope through `next/font`.

## Self-check basis

Colors and families listed above are the only ones an artboard may use without declaring a deviation. Every artboard was checked against this file before delivery; the token strips in "La dirección adoptada" are the declared deviations.
