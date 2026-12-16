# Product foundation

## Accounts
Individual buyer, printing company, supplier, corporate institution, creative professional. In production, accounts belong to people; organizations can have multiple members and capabilities. Account type selection in the prototype is not authorization.

## Main experience
Industry feed: portfolio posts, announcements, comments, reactions, follows and opportunities. Directory: discover by geography, capabilities and account type. Jobs: structured print requirements and quotes. Tenders: private institutional procurement and bid comparison. Supply: products, material RFQs, machinery and technical services. Trade: printer-to-printer subcontracting and capacity exchange. Workspaces: profiles, staff, portfolios, leads, quotes and orders.

## Production data model to implement
users, organizations, memberships (role and permissions), verification requests, locations, capabilities, posts, media, reactions, comments, follows, products, opportunities (type, visibility, deadlines, currency, specifications), invitations, bids, awards, purchase orders, conversations, conversation participants, messages, notifications, reports, audit events. All private reads and writes must be scoped to authorized organizations and users.

## Release sequence
1. Responsive layout and interactive local prototype (current).
2. Auth, PostgreSQL migrations, organization onboarding, role permissions, verification, profiles and media.
3. Persistent social feed, directory and moderation.
4. RFQs, confidential bidding, tender awards, supplier catalogue, trade requests and notifications.
5. Messages, order tracking, team permissions, audit history and billing.
6. Deployment and CI/CD only after owner approval.

## Constraints
Start in Nairobi and support configurable East African countries/currencies. Public procurement links must refer to official submission channels where required. Validate procurement policy locally before launch. No claims of verified companies until real verification exists. Do not collect confidential bids in browser-only storage.
