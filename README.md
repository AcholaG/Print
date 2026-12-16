# Print — printing industry network

Print is a provisional brand for a digital network connecting printing companies, suppliers, creatives, buyers and institutions across East Africa.

## Local development

Install Node.js 20.9 or later (a supported LTS is recommended), then run:

    npm install
    npm run dev

Open http://localhost:3000. Run npm run typecheck, npm run lint and npm run build before preparing a release.

## Foundation

- Next.js App Router, React, TypeScript, Lucide icons and responsive CSS.
- Industry feed, company directory, print jobs, private-tender UI, supplier listings and supply requests, trade printing, company workspace, saved items and message composer.
- Demo forms, filtering, local reactions, comments, follows, quotations and browser persistence.
- All sample entities and opportunities are fictional. No authentication, real verification, backend, uploads, messaging delivery, payment or access controls are implemented. Never use sensitive business information in this preview.
- No GitHub Actions, CI/CD or deployment configuration. No production database credentials are needed.

## Structure

- `src/app/(network)/` public network pages: `/` (feed), `/companies`, `/companies/[id]`, `/jobs`, `/tenders`, `/trade`, `/suppliers`, `/opportunities/[id]`, `/messages`, `/saved`. Search, location and tab filters live in the address (`?q=`, `?in=`, `?tab=`).
- `src/app/workspace/` the private business workspace, built on the Industrial Journal portal templates (sidebar with Create menu and attention counts, overview dashboard, request comparison and award): `/workspace`, `/workspace/requests`, `/workspace/requests/new`, `/workspace/requests/[id]`, `/workspace/quotes`, `/workspace/listings`, `/workspace/profile`, `/workspace/posts/new`.
- `src/lib/model.ts` types, `src/lib/demo.ts` fictional fixtures, `src/lib/store.ts` the browser-only preview store (replace with server data access when the backend lands).
- Quotations are private: the public opportunity page shows only your own; the buyer compares all of them in the workspace.

## Next milestones

See docs/PRODUCT.md and AGENTS.md. Connect real identity and organization authorization, PostgreSQL persistence and media storage before exposing business information. Keep brand and deployment choices provisional.
