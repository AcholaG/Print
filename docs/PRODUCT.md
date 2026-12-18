# Product

Printopia links printing businesses across Nairobi and East Africa in one professional network. Businesses keep a portal
and post their work; clients post jobs and tenders; printing businesses bid; suppliers sell to printers. Everyone
interacts on a feed.

## Account types and portals

| Account | Portal | Can post | Can bid on | Feed |
|---|---|---|---|---|
| Printing business | Business workspace (full) | Trade printing, supply requests | Print jobs, tenders, trade printing | Post, like, comment |
| Supplier | Supplier workspace | Products and services | Supply requests | Post, like, comment |
| Corporate client (companies, institutions, Industrial Journal manufacturers) | Procurement workspace (reduced) | Tenders, print jobs | — | Post, like, comment |
| Individual client | My print jobs (simple) | Print jobs | — | Like, comment, review completed jobs |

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
- Reputation works like Fiverr and Upwork, with no followers: jobs completed (awarded work the buyer marked completed), average rating, number of ratings and number of different clients who rated. One 1–5 star review per completed job, by the buyer. "Top printing businesses" ranks by jobs completed in the last 180 days, then average rating, then number of ratings. No invented figures.
- "Business verified by Printopia" only after staff approve a verification request (`organizations.verified_at`).
- Paid plans are extras, never limits: posting, quoting and bidding are free and unlimited. Featured placement is labelled and never changes the rankings. Prices are proposed and editable at /admin/plans.
- A confirmed email is needed to post, quote and message. Suspended organizations disappear from the network.
- Public government tenders are not taken over: link to official submission channels.

## Industrial Journal integration

Built on Printopia's side; see `docs/INTEGRATION-IJ.md` for the API, events and what IJ still has to add.

## Built

Accounts and portals, reviews and reputation, email (verification, password reset, notifications), team members and
roles, photo uploads (logos, post photos), business verification, reports and admin moderation (/admin), paid plans
with Paystack and profile statistics, the IJ integration, and the Cloudflare Workers configuration.

## Still to do

- Email (Resend) once the domain is ready; then REQUIRE_EMAIL_CONFIRMATION back to 1. Paystack key.
- Legal: set LEGAL_ENTITY_NAME, LEGAL_CONTACT_EMAIL, LEGAL_POSTAL_ADDRESS once the company is registered; have /terms and /privacy reviewed by a lawyer, then LEGAL_PAGES_FINAL=1. Register with the ODPC if required.
- The IJ side of the integration (in the IJ repository).
- A real sending domain for email (Resend) and Printopia's own Paystack keys.
