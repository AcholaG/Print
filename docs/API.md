# Printopia mobile API (v1)

The JSON API the Printopia app ([AcholaG/PrintApp](https://github.com/AcholaG/PrintApp)) uses. It runs inside this
Next.js app at `/api/v1`, on the same server and database as the website, and reuses the same functions and
permission checks (`src/lib/opportunities-write.ts`, `src/lib/orders/flow.ts`, `src/lib/books-data.ts`, …), so the
app and the website always agree on prices and rules.

- Live: `https://printopia.g2achola.workers.dev/api/v1` · Demo (fictional data): `https://printopia-demo.g2achola.workers.dev/api/v1`
- Code: `src/app/api/v1/**`, helpers in `src/lib/api/` (`http.ts` errors/sessions, `present.ts` JSON shapes).

## Conventions

- **Auth:** `POST /auth/sign-in` returns a token. Send it on every request as `Authorization: Bearer <token>`.
  Tokens last 90 days and are stored hashed in `sessions` (`client = 'mobile'`). Store it in the phone's secure storage.
- **Money** is integer minor units (cents): `amountMinor: 150000` = KES 1,500. Quantities are integers.
- **Paths** for images and files (`photo`, `logo`, `download`) are relative to the server; prefix the server address.
  File downloads need the same `Authorization` header.
- **Errors:** `{ "error": { "code", "message", "fields"? } }` with status 400 (bad body), 401 `unauthenticated`
  (sign in again), 403 `password_change_required` / `terms_required` / `blocked` (suspended, or email not confirmed),
  404 `not_found`, 409 `conflict`, 422 `invalid` (show `message`, and `fields` next to inputs), 429 `throttled`.
- **Uploads:** `multipart/form-data`. Where an endpoint takes data and files together, put the JSON in a `data` field.
- **Prices** shown in the app are previews: every order is priced again on the server.

## Account

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/meta` | | terms version, regions, currencies, categories, delivery labels, order statuses, `onlinePayments` |
| POST | `/auth/sign-in` | `email, password, device?` | `token, expiresAt, mustChangePassword` (10 failed tries per 15 min → 429) |
| POST | `/auth/sign-up` | `kind` (individual, corporate, printer, supplier), `name, orgName?, location, email, password, acceptTerms` (= `meta.termsVersion`), `device?` | `token, expiresAt` |
| POST | `/auth/sign-out` | | ends this token (call `DELETE /devices` first) |
| POST | `/auth/forgot-password` | `email` | always `ok` (a reset link is emailed; it opens the website) |
| GET | `/me` | | user, org, role, `can` (post, bidOn, publishPosts, sell), `pending` (passwordChange, terms) |
| PATCH | `/me` | `name?, emailNotifications?` | |
| POST | `/me/accept-terms` | `version` | |
| POST | `/me/password` | `current, password` | signs out every other session |
| POST | `/me/resend-verification` | | |
| POST / DELETE | `/devices` | `token` (ExponentPushToken[…]), `platform?` | push notifications on/off for this phone |

## Catalogue (no sign-in needed)

| Method | Path | Notes |
|---|---|---|
| GET | `/templates` | every service template: groups, options, roles, area/book/box rules |
| GET | `/services?template=&category=&org=&q=` | priced services (`fromMinor`, `fromLabel`) |
| GET | `/services/:id` | template + the printer's `pricing`, design and sample fees, `depositBps`, `deliveryOptions` |
| POST | `/services/:id/quote` | `{ selection, design?, sample?, deliveryOptionId? }` → lines, discount, fees, delivery, `totalMinor`, `dueNowMinor` |
| GET | `/products?org=&q=&category=` · `/products/:id` | store products; `offer.tiers` = retail/wholesale by size and grade |
| GET | `/companies?kind=&category=&region=&q=` · `/companies/:slug` | directory and profiles with reputation, reviews, services, products |

`selection` = `{ choices: { groupId: optionId }, quantity, split?: { sizeOptionId: n } (apparel), dims?: { w, h, d? } (area, box), pages?, colour?: "bw"|"colour"|"mixed", colourPages? }`.

## Opportunities

| Method | Path | Notes |
|---|---|---|
| GET | `/opportunities?kind=&audience=&region=&q=` | open public print jobs, tenders, trade printing, supply requests |
| GET | `/opportunities?for=me` | open ones this business can bid on (with invite-only tenders it was invited to) |
| POST | `/opportunities` | `{ kind, tenderAudience?, title, specifications, quantity, location, currency, budgetMinor?, closesOn (YYYY-MM-DD), inviteOnly?, invite?: orgIds }` |
| GET | `/opportunities/:id` | owner: all bids and invitations; bidder: its own bid only; invite-only = 404 to others |
| POST / DELETE | `/opportunities/:id/bid` | `{ amountMinor, promotionalAmountMinor? (suppliers, lower), leadTimeDays, details }` / withdraw |
| POST | `/opportunities/:id/award` · `/status` · `/complete` · `/review` | `{ bidId }` · `{ status }` · – · `{ rating, body? }` (owner only) |
| GET | `/requests` · `/bids` | what this organization posted · its own bids |

## Orders

| Method | Path | Notes |
|---|---|---|
| GET | `/orders?as=buyer\|seller` | |
| POST | `/orders/service` | JSON, or multipart with `data` + up to 5 `designFiles`: `{ serviceId, selection, design: "upload"\|"request", sample?, delivery: "collect"\|"deliver", deliveryOptionId?, address?, notes? }` |
| POST | `/orders/product` | `{ productId, quantity, variant? ("size\|grade"), delivery, deliveryOptionId?, address?, notes? }` |
| GET | `/orders/:id` | spec, amounts, `due`, `steps` this side may take, timeline, files (`download`), payments, review |
| POST | `/orders/:id/steps` | `{ step, note? }`: start, approve, changes (note required), ready, dispatch (fully paid), received, cancelBuyer, cancelSeller |
| POST | `/orders/:id/files` | multipart `files` + `note`: seller → proof (order goes to approval); buyer → more artwork |
| POST | `/orders/:id/pay` | `{ url }`: open Paystack checkout in the in-app browser, then reload the order |
| POST | `/orders/:id/record-payment` | seller, while online payment is off (`meta.onlinePayments = false`) |
| POST | `/orders/:id/review` | buyer, after completion: `{ rating, body? }` |

## Print on Demand

| Method | Path | Notes |
|---|---|---|
| GET / POST | `/pod` | list (+ `types`) / create `{ type, name, publisher?, version?, notes?, spec: { choices, pages, colour, colourPages } }` |
| GET / PUT / DELETE | `/pod/:id` | item with `specLines`, files and orders |
| POST | `/pod/:id/files` | multipart `purpose` (interior\|cover) + `file` |
| GET | `/pod/:id/prices?qty=` | every printer's price for the run and a proof copy |
| POST | `/pod/:id/orders` | `{ serviceId, proof?, quantity?, sample?, delivery, deliveryOptionId?, address?, notes? }` |

## Messages

`GET /messages` (latest 100, to or from this organization) · `POST /messages { to: orgId, body }`.

## Push notifications

The same account notifications that are emailed (new bid, award, order steps, proofs, messages, …) are pushed to every
phone registered with `POST /devices`, through Expo's push service (`src/lib/push.ts`). `data.path` is the website path
the notification is about (e.g. `/workspace/orders/<id>`); the app opens the matching screen. Tokens Expo reports as
unregistered are deleted. Optional `EXPO_ACCESS_TOKEN` secret if the Expo project enables enhanced push security.
