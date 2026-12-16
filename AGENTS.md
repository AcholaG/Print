# Development guidance

- Do not add GitHub Actions, CI/CD or deployment configuration until the owner explicitly requests them.
- Print is a working name, not a finalized brand. Keep the logo and tokens replaceable.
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
