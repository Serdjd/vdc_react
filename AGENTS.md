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
```
- **pnpm is canonical** (`pnpm-lock.yaml`, Dockerfile). A stale `package-lock.json` is also tracked — never run `npm install`/`npm ci`; it desyncs the tree.
- No `typecheck` script: use `pnpm exec tsc --noEmit`.
- No test suite and no CI. Do not add test scripts unless asked.

## Environment
- `BACKEND_URL` (default `http://localhost:8080`) is read only in server code: `src/lib/fetchWithAuth.ts` and `src/component/login/action.ts`.
- `next.config.ts` copies it into `env`, so it is **inlined at build time**; changing it on a running container has no effect. Docker passes it as a build `ARG`.
- `.env*` is gitignored (`.env.example` exists). The root layout also calls `dotenv.config()`; don't add more dotenv wiring.
- Docker: `output: "standalone"`, runs `node server.js` on **port 3030** (not 3000).

## Routing and auth
- All pages live under `src/app/[lng]/`. In Next 16 `params` is a Promise — `await params`.
- `src/proxy.ts` is the Next 16 replacement for `middleware.ts` (that convention is deprecated; there is no `middleware.ts`). It only redirects `/` based on the auth cookie and pushes logged-in users away from `/login`. **Dashboard protection is commented out**, so dashboard routes are not actually guarded.
- Auth is a JWT in the httpOnly cookie `auth_token` (`AUTH_COOKIE` in `src/lib/auth.ts`). It is set by the `loginSubmit` Server Action (`src/component/login/action.ts`), which calls backend `/auth/login`, `/auth/signup`, and `/users/me`.
- Server-side backend calls go through `fetchWithAuth` (`src/lib/fetchWithAuth.ts`) — it attaches `Authorization: Bearer` from the cookie and is server-only. Client logout calls `GET /api/auth/logout`.
- `src/store/authStore.ts` is UI state only; it never validates the cookie.

## Data model
- `src/store/inventoryStore.ts` holds the whole domain model (`Item`, `Member`, `location`, `history`, `tags`) plus **in-memory mock data**. Nothing persists and no backend is wired yet — a refresh resets it. This file is the backend integration point.
- Settings-managed custom options (category/status/location/section) also live in this store.
- `src/component/dashboard/DashBoard.tsx` is dead legacy markup. The live shell is `DashboardShell.tsx` — edit that one.

## i18n
- Only the `auth` namespace exists (`public/locales/{en,es}/auth.json`).
- A new namespace must be imported and added to `resources` in `src/lib/i18n/setting.ts`; translation files are imported statically, not loaded at runtime.
- Client components use `useT('auth')` (`src/lib/i18n/useT.ts`); server code uses `initI18nServer(lng)`.
- Never call `i18next.changeLanguage` during render — `I18nProvider` does it in `useEffect` to avoid a setState-during-render warning (see `src/lib/i18n/client.ts`).
- Dashboard/settings UI copy is hardcoded Spanish; the JSON files only cover login/register.

## Styling
- Tailwind v4 via PostCSS. Theme tokens in `src/app/globals.css` `@theme`: `base`, `surface`, `raised`, `border`, `primary`, `muted`, `blue`, `yellow`, `success`, `danger` → use `bg-surface`, `text-muted`, `border-border`, etc. Ignore hex values from older docs.
- Style native `<select>` with the `sel` class (defined in `globals.css`).
- Icons are SVGs in `public/icons/` referenced as `/icons/*.svg`; new icons are inline JSX.

## Conventions
- Biome (not ESLint/Prettier): 2-space indent, double quotes, import organizing on. Run `pnpm format` before committing.
- `@/*` maps to `src/*`.
- React Compiler is enabled: don't add `useMemo`/`useCallback` for performance by default.
- Client components start with `"use client"`; Server Actions live in `action.ts` beside the component that uses them.
- Quote object keys containing non-ASCII characters (`'Trombón': …`).
