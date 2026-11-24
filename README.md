This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

Create a `.env.local` file with the base URL of the auth backend:

```bash
BACKEND_URL=http://localhost:8080
```

Then run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Auth API client

Every endpoint of `docs/api/auth-openapi.yaml` is available as a typed function in
`src/lib/api`, named after its `operationId`. The client is server-only: it reads the session
cookies and injects the access token, and it refreshes the session once when the backend answers
`401`.

```ts
import { instruments, listRehearsals } from "@/lib/api";

const inventory = await instruments();
const rehearsals = await listRehearsals();
```

The TypeScript types come from the vendored OpenAPI document and are never edited by hand. After
the backend contract changes, replace `docs/api/auth-openapi.yaml` and regenerate them:

```bash
npm run api:types
```

## Route protection

`middleware.ts` redirects `/[lng]/home` to `/[lng]/login` when there is no session cookie, and the
other way round for logged in users. Sessions live in httpOnly cookies (`src/lib/auth/session.ts`),
set by the server actions in `src/lib/auth/actions.ts`.
This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
