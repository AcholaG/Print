# Development guidance

- Do not add GitHub Actions, CI/CD or deployment configuration until the owner explicitly requests them.
- The platform is called Printopia. The logo is `src/components/Logo.tsx` (also `src/app/icon.svg`); keep it simple.
- Prioritize responsive, accessible, professional East African B2B user experience.
- Separate public profiles from private organization workspaces. Model organization membership and authorization server-side before enabling real transactions.
- Keep formal bids private; never publish competitor quotes. Distinguish private tenders from public procurement opportunities.
- Never commit credentials or live customer data; seed fixtures must be fictional.
- Keep types, data access, reusable components and routes separated as the application grows.
- Run typecheck, lint and build locally when dependencies are available; report untested changes accurately.
- Data: Drizzle + node-postgres (`src/db`). Change the schema, then `npm run db:generate`; never edit applied migrations. Money in integer minor units.
- Permissions per account type live in `src/lib/accounts.ts`; enforce them in server actions, not only in the UI. Private pages call `requireSession()`.
- Bids are readable only by the bidder and the opportunity owner (`bidsForOwner`, `ownBid`). Award only through `awardBid`.
- Rankings and counts come only from our own tables. No invented ratings or statistics.
- `scripts/sample-data.mts` is fictional data for development; never run it against production.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
