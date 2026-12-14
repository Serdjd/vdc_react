# AGENTS.md — vdc_react

Band inventory app: track instruments and costumes, assign them to musicians.
Next.js 16.0.5 (App Router) + React 19.2 with **React Compiler**, Zustand 5, Tailwind v4, Biome 2, i18next.

## Commands
```bash
pnpm dev       # http://localhost:3000
pnpm build
pnpm start
pnpm lint      # biome check — read-only (lint + format check)
pnpm format    # biome format --write
pnpm test      # vitest run (jsdom + Testing Library)
```
- **pnpm is canonical** (`pnpm-lock.yaml`, Dockerfile). A stale `package-lock.json` is also tracked — never run `npm install`/`npm ci`; it desyncs the tree.
- No `typecheck` script: use `pnpm exec tsc --noEmit`.
- Tests: vitest + jsdom + Testing Library (`vitest.config.ts`, `src/test/setup.ts`). Test files are `src/**/*.test.ts[x]`; components that read copy render through `renderWithI18n` (`src/test/render.tsx`). Tests cover component behaviour (no layout engine in jsdom), so visual/layout claims still need the dev server. No test workflow in CI.

## Environment
- `BACKEND_URL` (default `http://localhost:8080`) is read only in server code: `src/lib/api/config.ts` (`backendBaseUrl`) and `src/lib/auth/rotation.ts` (through this client). No client component may import them.
- `next.config.ts` copies it into `env`, so it is **inlined at build time**; changing it on a running container has no effect. Docker passes it as a build `ARG`.
- `.env*` is gitignored (`.env.example` exists). The root layout also calls `dotenv.config()`; don't add more dotenv wiring.
- Docker: `output: "standalone"`, runs `node server.js` on **port 3030** (not 3000). `docker-compose.yml` builds locally; `deploy/portainer-stack.yml` is the image-only stack for the server.
- CI/CD: GitHub Actions publishes the image to Docker Hub (`docker-publish.yml`) and redeploys the Portainer stack through its webhook (`deploy-portainer.yml`). Setup, secrets and the self-hosted runner: `docs/deployment.md`.

## Routing and auth
- All pages live under `src/app/[lng]/`. In Next 16 `params` is a Promise — `await params`.
- `src/proxy.ts` is the Next 16 replacement for `middleware.ts` (that convention is deprecated; there is no `middleware.ts`). It guards `/[lng]/dashboard/**` (a visitor without the refresh cookie goes to `/login`), redirects the legacy `/[lng]/home` to the dashboard, and pushes logged-in users away from `/login`.
- Auth is a JWT in httpOnly cookies whose names live in `src/lib/auth/cookie-names.ts`: `vdc_access_token`, `vdc_refresh_token`, `vdc_session_expires_at` and the short-lived `vdc_refresh_attempt` marker. The session is set by `loginSubmit` in the `src/lib/auth/actions.ts` server actions, which call backend `/auth/login`, `/auth/signup` and `/users/me`.
- Server-side backend calls go through `src/lib/api/client.ts` (`apiRequest`) — server-only, it attaches `Authorization: Bearer` from the session cookie. A token that is missing or expired is rotated once, by `src/lib/auth/rotation.ts`, either inside a server action (which persists the new cookies) or through `GET /api/auth/refresh`, the one route handler that writes cookies on a redirect. A rotation the backend refuses ends the session; one that could not run keeps it. Logout is the `logoutSubmit` server action: there is no `/api/auth/logout` route.
- `src/store/authStore.ts` is dead UI state — nothing imports it, and it never validates the cookie. Don't build on it.

## Data model
- There is no client-side domain store. `src/lib/dashboard/*` reads the backend on the server through `src/lib/api` and hands view models (`src/component/dashboard/view.ts`) to the client components; writes go through the server actions beside them (`action.ts` for the catalogs, `item-action.ts`, `member-action.ts`).
- Pages under `src/app/[lng]/dashboard/` are thin server wrappers: overview, inventory, inventory/[id], members, members/[id] and settings. `/[lng]/home` only redirects to the dashboard. The shell is `DashboardShell.tsx` + `Sidebar.tsx`; a read during a render passes `RENDER_SAFE` (`mayRotateSession: false` plus a deadline) so it never rotates the session.
- Editable catalogs (locations, statuses, tags, categories, played instrument types, groups) are the backend's; the settings page reads them through the `/admin/*` variants and falls back to the public readers when those are unavailable.

## i18n
- One source of copy: `public/locales/{en,es}/i18n.json`, the only namespace (`auth`). Dashboard copy lives there under the nested `dashboard` key, so components keep using `t("dashboard.…")`; `src/lib/i18n/setting.ts` wires the file straight into the bundle with no merge step. Never reintroduce a second copy location.
- Login, register and dashboard copy all go through i18next; nothing is hardcoded in a component.
- Spanish is Spain Spanish (tuteo: «Entra», «Puedes», «Pídele»), never voseo, and English is complete: both files carry the same key set. Fixed vocabulary lives in `design/vdc-rework/06-locales-es-en.html`.
- Client components use `useT('auth')` (`src/lib/i18n/useT.ts`); server code uses `initI18nServer(lng)`.
- Never call `i18next.changeLanguage` during render — `I18nProvider` does it in `useEffect` to avoid a setState-during-render warning (see `src/lib/i18n/client.ts`).
- Dashboard/settings UI copy goes through i18next (`t("dashboard.…")`), not hardcoded strings.

## Styling
- Tailwind v4 via PostCSS. Theme tokens in `src/app/globals.css` `@theme`: `canvas` (paper `#f7f5f0`), `surface` (cards `#ffffff`), `border`, `border-strong`, `ink`, `ink-2`, `green`, `green-soft`, `ochre`, `ochre-line`, `ok`, `danger` → use `bg-canvas`, `bg-surface`, `text-ink`, `text-ink-2`, `border-border-strong`, etc. `canvas` rather than `base` on purpose: a colour named `base` collides with Tailwind's `text-base` font size.
- Fields, buttons, tags, cards and error banners come from `src/component/ui/`; do not copy their classes into a view. Fields use `border-strong` for a boundary that clears WCAG 1.4.11 (3.43:1), which plain `border` does not.
- Every list of choices is `CustomSelect` (`src/component/ui/CustomSelect.tsx`), never a native `<select>`: it paints the list itself in a portal, so it survives a card's `overflow-hidden`, and it carries `name` so a Server Action still receives the value. Pass its copy in (`label`, `placeholder`, `requiredMessage`, `noOptionsLabel`) — the component holds no strings.
- Multi-value catalog fields (tags, played instrument types) are `TagEditor` (`src/component/ui/TagEditor.tsx`): chips with a 24x24 ✕ plus a `CustomSelect` picker restricted to catalog entries not yet attached, and one hidden `name` field per id — the repeated shape `item-action.ts`/`member-action.ts` read. Members must pass `sectionMarker` (`tagSection`/`playedSection`) or the action reads the stored values back and ignores the edit. Only real booleans (`federated`) stay checkboxes.
- Waiting states use `BandLoader`/`LoadingScreen` (`src/component/ui/`) with the band crest at `public/logo-banda.jpg`, wired through `src/app/[lng]/loading.tsx` and `src/app/[lng]/dashboard/loading.tsx`. The root layout's `Suspense` fallback uses `BandLoader` alone: it renders outside `I18nProvider`, so it cannot read copy.
- Mobile-first: every list renders rows below `md` and a real table from `md` up; never reintroduce a `min-w-[…]` inside `overflow-x-auto`.
- Icons are SVGs in `public/icons/` referenced as `/icons/*.svg`; new icons are inline JSX.

## Conventions
- A rejected write is classified in `src/lib/api/errors.ts` (`failureCodeFor`: 400/422 `invalid`, 403 `forbidden`, 404 `notFound`, else `backend`) and the banner renders `dashboard.forms.errors.<code>` / `dashboard.settings.errors.<code>`. The `detail` shown to the user comes from the backend's `ProblemDetail.detail`, then `title`.

- Biome (not ESLint/Prettier): 2-space indent, double quotes, import organizing on. Run `pnpm format` before committing.
- `@/*` maps to `src/*`.
- React Compiler is enabled: don't add `useMemo`/`useCallback` for performance by default.
- Client components start with `"use client"`; Server Actions live in `action.ts` beside the component that uses them.
- Quote object keys containing non-ASCII characters (`'Trombón': …`).
