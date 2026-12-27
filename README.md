# Velocity Drive

Premium exotic, luxury, and electric vehicle rentals. Customers search the fleet, reserve with simulated payment authorization, and manage trips. Administrators run fleet, reservation, and approval operations.

The app is a Next.js (App Router) project with TypeScript and Tailwind CSS. Authenticated data is served by the Next.js route handlers under `app/api`.

## Run locally

```bash
npm install
npm run dev
```

Open the site printed by Next.js. Quick access and registered sign-in both use `/api` on the same origin. Do not point the client at a separate API process.

Optional environment variables are listed in `.env.example`.

```bash
npm run lint
npx tsc --noEmit
npm run build
```

## Access model

- **Registered accounts** live in the shared production dataset. Each customer only receives their own reservations.
- **Quick access** (Continue as Customer / Continue as Admin) mints a new private workspace on every sign-in. Each workspace starts from the sample fleet and reservations, with a fixed customer profile (Julian Mercer) and operations profile (Victoria Caldwell). Edits stay in that workspace and are not copied into the next sign-in.
- Resetting session data restores the current quick-access workspace only. Registered accounts are never modified.

Locally, workspace data is written to `.velocity-data/`, which is gitignored. Vercel’s filesystem is read-only and is not shared across serverless instances, so production quick-access workspaces travel with the browser as an HMAC-signed snapshot instead. Set `JWT_SECRET` in production so those snapshots and session cookies cannot be forged with the development fallback. Registered accounts on Vercel stay on the instance that created them until a shared database is attached.
