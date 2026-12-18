# Printopia — printing industry network

Printopia is a provisional brand for a digital network connecting printing businesses, suppliers and clients (companies, institutions and individuals) across East Africa.

## Local development

Install Node.js 20.9 or later and PostgreSQL, then:

    npm install
    cp .env.example .env.local        # set DATABASE_URL
    npm run db:migrate
    npm run dev

Run `npm run typecheck`, `npm run lint` and `npm run build` before a release. After changing `src/db/schema.ts`, run
`npm run db:generate` and commit the new migration; never edit an applied migration.

## Seeded marketplace demo

Create a separate local PostgreSQL database named `printopia_demo`. In `.env.local`, set `DATABASE_URL` to that database and set `PRINTOPIA_DEMO=1` to display the fictional-data banner. Set your own `SAMPLE_PASSWORD` (at least 10 characters) if you want to sign in to the sample workspaces.

    npm run db:migrate
    npm run db:sample
    npm run dev

The demo includes four printers, two suppliers, a corporate buyer, and an individual buyer. Samples cover public jobs and tenders, an invite-only tender, private bids, a completed job, listings and industry posts. Individual buyers publish print requests through their workspace.

Use `printer@sample.print.test`, `supplier@sample.print.test`, `corporate@sample.print.test`, or `client@sample.print.test` with the local sample password. `packaging@sample.print.test` and `signage@sample.print.test` offer two additional printer accounts. Reruns keep existing demo records and avoid duplicate fixtures. Seed a fresh demo database to reset sample activity and closing dates.

### Hosted demo

https://printopia-demo.g2achola.workers.dev runs the same build as the live site with `wrangler.demo.jsonc`:
its own database (`printopia_demo` on the Neon project, never the live `neondb`), its own image bucket
(`printopia-demo-media`), `PRINTOPIA_DEMO=1` (banner on every page, not indexed), no cron and no real email.

    npm run deploy:demo                                   # same build, demo Worker
    DATABASE_URL=<printopia_demo url> PRINTOPIA_DEMO=1 DEMO_REMOTE=1 SAMPLE_PASSWORD=<demo password> npm run db:sample

The seed prints the post photo keys; upload each file to `printopia-demo-media` under its key
(`npx wrangler r2 object put printopia-demo-media/<key> --file public/print/<name>.webp --remote`).
Closing dates are set relative to the day it was seeded and reruns keep existing rows, so to refresh the demo:
drop and recreate the `printopia_demo` database in Neon, run the migrations against it, then seed again.

## Selling on Printopia

- **Service templates** (`src/lib/catalog/templates.ts`): what a printing service is made of (sizes, paper weights,
  materials, per piece / per metre / per m²). Printers pick one and set their prices; the price is computed by
  `src/lib/catalog/pricing.ts` in the browser and again on the server. Add templates there; never rename ids in use.
- **Orders** (`src/lib/orders/`): placing, the status steps (payment, proof/sample approval, production, ready,
  dispatch, received), private design/proof files (R2 bucket bound as `FILES`), and payments.
- **Payments**: Paystack split payments to each seller's subaccount, with Printopia's commission (admin → Plans) as
  the transaction charge. Set `PAYSTACK_SECRET_KEY`; webhook `<APP_URL>/api/webhooks/paystack`. Until then sellers
  record payments made to them directly.

## Mobile app API

The Printopia app ([AcholaG/PrintApp](https://github.com/AcholaG/PrintApp), Expo) talks to this server through a JSON API at `/api/v1` with bearer tokens. See [docs/API.md](docs/API.md).

## Structure

- `src/app/(home)/` marketplace homepage, quote entry and procurement.
- `src/app/(network)/` public pages: `/feed`, `/companies`, `/jobs`, `/tenders`, `/trade`, `/suppliers`, `/opportunities/[id]`, `/messages`, `/saved`, `/sign-in`, `/sign-up`.
- `src/app/workspace/` the private portals, one per account type, on the Industrial Journal portal templates.
- `src/app/actions/` server actions; every write checks the session and the account type.
- `src/db/` Drizzle schema; `drizzle/` migrations; `src/lib/data/` queries; `src/lib/auth/` sessions and passwords; `src/lib/accounts.ts` account types and permissions.
- See `docs/PRODUCT.md` for account types, rules and the Industrial Journal integration.

## Deploying (Cloudflare Workers + Neon)

Same setup as Industrial Journal and DGL: OpenNext on Cloudflare Workers (`wrangler.jsonc`, `open-next.config.ts`,
`custom-worker.ts`), PostgreSQL on Neon, images in the R2 bucket `print-media`.

1. `npx wrangler r2 bucket create print-media`
2. Run the migrations against Neon: `DATABASE_URL=<neon url> npm run db:migrate`
3. Secrets: `npx wrangler secret put DATABASE_URL` (Neon, pooled is fine), `CRON_SECRET` (32+ chars), and when ready
   `RESEND_API_KEY`, `PAYSTACK_SECRET_KEY`, `IJ_SHARED_SECRET`. Set `APP_URL`, `EMAIL_FROM` and `IJ_EVENTS_URL` in `vars`.
4. `npm run deploy`
5. Admins: `DATABASE_URL=<neon url> npm run admin:create -- you@example.com` creates a super admin with a temporary
   password (they must choose their own at first sign-in); `npm run admin:grant -- <email>` promotes an existing login.

Live (temporary address): https://printopia.g2achola.workers.dev. Until email sending is set up, `REQUIRE_EMAIL_CONFIRMATION` is "0"
in `wrangler.jsonc`; set it back to "1" with `RESEND_API_KEY`.

The cron runs hourly (`7 * * * *`) so Neon can scale to zero between runs. Never load sample data into production.

## Next milestones

See "Still to do" in docs/PRODUCT.md. Brand: Printopia; logo files in docs/brand/
