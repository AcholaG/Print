# Product

Print links printing businesses across Nairobi and East Africa in one professional network. Businesses keep a portal
and post their work; clients post jobs and tenders; printing businesses bid; suppliers sell to printers. Everyone
interacts on a feed.

## Account types and portals

| Account | Portal | Can post | Can bid on | Feed |
|---|---|---|---|---|
| Printing business | Business workspace (full) | Trade printing, supply requests | Print jobs, tenders, trade printing | Post, like, comment |
| Supplier | Supplier workspace | Products and services | Supply requests | Post, like, comment |
| Corporate client (companies, institutions, Industrial Journal manufacturers) | Procurement workspace (reduced) | Tenders, print jobs | — | Post, like, comment |
| Individual client | My print jobs (simple) | Print jobs | — | Like, comment, follow |

The rules live in `src/lib/accounts.ts` and are enforced in the server actions (`src/app/actions/network.ts`).
Every account acts through an organization; an individual's organization is their personal profile.

## Pages

- Discover (`/`): open tenders, new print jobs, top printing businesses, supply requests, trade printing, suppliers, latest posts.
- Feed (`/feed`), directory (`/companies`, `/companies/[slug]`), `/jobs`, `/tenders`, `/trade`, `/suppliers`, `/opportunities/[id]`, `/messages`, `/saved`.
- Workspace (`/workspace/...`): overview, requests with bid comparison and award, quotations sent, listings, profile, posts.

## Rules

- Bids are private: only the bidder and the buyer see them. One bid per organization per opportunity; it can be updated or withdrawn while open.
- Award is a conditional update (once only, by the owner, on an open or closed opportunity) in the same transaction that marks the other bids not selected.
- Money is integer minor units (cents). Dates are Nairobi dates.
- "Top printing businesses" is ranked only from our own records (contracts won on Print in 180 days, then followers). No ratings until reviews exist; no invented figures.
- No "verified" label until verification exists (`organizations.verified_at`).
- Public government tenders are not taken over: link to official submission channels.

## Industrial Journal integration (next)

Manufacturers in the IJ Workspace post tenders to Print's printing businesses; bidding happens on Print.

1. IJ sends a signed request (same HMAC scheme as `lib/dgl-sign.ts` in IJ) to `POST /api/integrations/tenders`.
2. Print finds or creates the manufacturer's organization (`source = industrial_journal`, `external_ref` = IJ company id, kind `corporate`) and creates the tender (`opportunities.source/external_ref`, unique, so retries are safe).
3. Printers bid on Print as usual.
4. The manufacturer compares and awards either from a Print procurement workspace (linked account) or from IJ through a signed read/award API. Print notifies IJ of the award; IJ reads it back before acting.

The schema already has the `source` and `external_ref` columns for this.

## Still to build

Email verification and password reset, team members and roles, photo uploads (portfolio, logos), notifications by
email, reviews after awarded jobs, business verification, the IJ integration, admin moderation, paid plans, deployment.
