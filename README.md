# Printopia — printing industry network

Printopia is a provisional brand for a digital network connecting printing businesses, suppliers and clients (companies, institutions and individuals) across East Africa.

## Local development

Install Node.js 20.9 or later and PostgreSQL, then:

    npm install
    cp .env.example .env.local        # set DATABASE_URL
    npm run db:migrate
    npm run db:sample                 # optional fictional data; set SAMPLE_PASSWORD to create sample sign-ins
    npm run dev

Run `npm run typecheck`, `npm run lint` and `npm run build` before a release. After changing `src/db/schema.ts`, run
`npm run db:generate` and commit the new migration; never edit an applied migration.

## Structure

- `src/app/(network)/` public pages: Discover (`/`), `/feed`, `/companies`, `/jobs`, `/tenders`, `/trade`, `/suppliers`, `/opportunities/[id]`, `/messages`, `/saved`, `/sign-in`, `/sign-up`.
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
