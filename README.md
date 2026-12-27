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

- **Registered accounts** belong to the person who created them. Each customer only receives their own reservations. On Vercel the account, its reservations, and its notifications travel with that browser in an encrypted snapshot (`x-vd-account`), so a later serverless instance still recognizes the signed-in customer. Logging out clears the session cookie and token. The encrypted account stays in that browser so the same person can sign in again. This is not a shared database: another device cannot see the account, and reservations made in a different browser are not visible. No database URL is configured in this project.
- **Quick access** (Continue as Customer / Continue as Admin) mints a new private workspace on every sign-in. The workspace starts with the sample fleet, default approval settings, and fixed profiles for Julian Mercer and Victoria Caldwell. It does not start with reservations or notifications. Later sign-ins do not see that workspace's changes.
- Resetting session data clears that workspace's reservations, notifications, and profile changes, then restores the default fleet and approval settings. Registered accounts are never modified.

Locally, workspace data is written to `.velocity-data/`, which is gitignored. Vercel’s filesystem is read-only and is not shared across serverless instances, so production quick-access workspaces travel with the browser as an HMAC-signed snapshot. Registered accounts use a separate AES-GCM snapshot so a signed-in browser keeps its session and reservations across instances. Set `JWT_SECRET` in production so those snapshots and session cookies cannot be forged with the development fallback. A shared database is still required before the same registered account can be used from another device.
