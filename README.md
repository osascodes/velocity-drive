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
- **Quick access** (Continue as Customer / Continue as Admin) mints a new private workspace on every sign-in. The workspace is seeded with the sample fleet and reservations, plus one customer profile and one operations profile chosen from a fixed roster. Later sign-ins do not see that workspace's changes.
- Resetting session data restores the current quick-access workspace only.

Workspace state is stored in `.velocity-data/`, which is gitignored.
