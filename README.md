# Print — printing industry network

Print is a provisional brand for a digital network connecting printing businesses, suppliers and clients (companies, institutions and individuals) across East Africa.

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

## Next milestones

See "Still to build" in docs/PRODUCT.md. No GitHub Actions, CI/CD or deployment configuration until the owner asks. Keep the brand provisional.
