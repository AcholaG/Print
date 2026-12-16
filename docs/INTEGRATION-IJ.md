# Industrial Journal ↔ Printopia

Industrial Journal (IJ) manufacturers post tenders to Printopia's printing businesses. Bidding happens on Printopia.
Both award paths work:

- **In the IJ Workspace** (Option B): IJ shows the bids and awards through the signed API below.
- **In the linked Printopia portal** (Option A): IJ asks Printopia for a one-time sign-in link; the manufacturer lands in its
  Printopia procurement portal (a corporate account) and compares, awards, completes and reviews there.

Whichever path is used, the same rules apply (`src/lib/workflow.ts`): award once, only a submitted bid, never after
an award; only awarded work can be marked completed; only completed work can be reviewed (on Printopia).

## Signing

Every request in both directions is signed with `IJ_SHARED_SECRET` (32+ characters, the same value on both sites),
using IJ's existing scheme (`lib/dgl-sign.ts` there, `src/lib/integrations/sign.ts` here):

```
x-dgl-source:    industrial-journal   (IJ → Printopia)   |   print   (Printopia → IJ)
x-dgl-timestamp: Unix seconds (±300 s)
x-dgl-signature: v1=<hex HMAC-SHA256 of "<timestamp>.<METHOD> <path+query>.<body>">
```

## IJ → Printopia API (`/api/integrations/ij/…`)

| Method and path | Body | Result |
| --- | --- | --- |
| `POST /tenders` | `{ tender_ref, manufacturer: { ref, name, location?, description?, website? }, title, specifications, quantity, location, currency, budget_minor?, closes_on: "YYYY-MM-DD" }` | 201 created / 200 existing. Idempotent on `tender_ref`. Updates apply only while open with no bids. Creates the manufacturer's Printopia organization (a corporate client) on first use. |
| `GET /tenders/<ref>` | — | Status, `awarded_bid_id`, and the bids (price, lead time, terms, bidder name, verification date, jobs completed, rating, number of ratings). Only for the manufacturer that owns the tender. |
| `POST /tenders/<ref>/award` | `{ bid_id }` | 200 `{ awarded, tender }`; 409 if it can't be awarded. Bidders are emailed; no prices are shared with other bidders. |
| `POST /tenders/<ref>/status` | `{ status: open \| closed \| cancelled \| completed }` | `completed` confirms delivery of awarded work, so it counts towards the printer's jobs completed and the manufacturer can rate it on Printopia. |
| `POST /sign-in-link` | `{ manufacturer: {…}, user: { email, name } }` | `{ url, expires_at }`: a single-use link valid for two minutes into the manufacturer's Printopia portal. IJ must only ask for it for a signed-in IJ user whose email IJ has confirmed and who belongs to that company. An email already used by a different Printopia account is refused (409). |

## Printopia → IJ events

Queued in `integration_events` in the same request as the change and delivered by the hourly cron to
`IJ_EVENTS_URL` with retries (5 min doubling, up to 12 h, 12 attempts):

```json
{ "id": "<event uuid>", "kind": "bid.submitted | tender.awarded | tender.completed", "payload": { "tender_ref": "…", "opportunity_id": "…" }, "created_at": "…" }
```

Events carry references only. **IJ must read the tender back** (`GET /tenders/<ref>`) before acting, and should treat
event ids as idempotency keys.

## Still to do on the IJ side

- A "Send to Printopia" action on a manufacturer's tender that calls `POST /tenders`.
- A bids panel in the IJ Workspace that reads `GET /tenders/<ref>`, with Award, Close and Mark completed buttons.
- An "Open in Printopia" button that requests a sign-in link and redirects.
- A receiver at `IJ_EVENTS_URL` that checks the signature (source `print`) and refreshes the tender.
