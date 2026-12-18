import { sql } from "drizzle-orm";
import { bigint, boolean, check, customType, date, index, integer, jsonb, pgEnum, pgSequence, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

// Account types. Every account acts through an organization: a printing business, a supplier, a corporate client
// (companies, institutions, Industrial Journal manufacturers) or an individual client's personal profile.
export const orgKind = pgEnum("org_kind", ["printer", "supplier", "corporate", "individual"]);
export const memberRole = pgEnum("member_role", ["owner", "admin", "member"]);
// Where a record came from: created on Printopia, or sent by a partner platform (Industrial Journal).
export const recordSource = pgEnum("record_source", ["print", "industrial_journal"]);
export const opportunityKind = pgEnum("opportunity_kind", ["print_job", "tender", "trade_printing", "supply_request"]);
export const opportunityStatus = pgEnum("opportunity_status", ["open", "closed", "awarded", "cancelled"]);
// Public: listed on the network for every eligible business. Invited: only the invited businesses see it and may bid.
export const opportunityVisibility = pgEnum("opportunity_visibility", ["public", "invited"]);
// Who may bid on a tender: printing businesses (default) or suppliers.
export const tenderAudience = pgEnum("tender_audience", ["printer", "supplier"]);
export const bidStatus = pgEnum("bid_status", ["submitted", "withdrawn", "awarded", "not_selected"]);
export const postKind = pgEnum("post_kind", ["update", "portfolio", "announcement"]);
export const savedType = pgEnum("saved_type", ["post", "opportunity"]);
export const tokenPurpose = pgEnum("token_purpose", ["verify_email", "reset_password"]);
export const verificationStatus = pgEnum("verification_status", ["pending", "approved", "rejected"]);
export const reportItem = pgEnum("report_item", ["post", "opportunity", "review", "organization"]);
export const reportStatus = pgEnum("report_status", ["open", "actioned", "dismissed"]);
export const paymentStatus = pgEnum("payment_status", ["pending", "success", "failed", "abandoned", "mismatch"]);

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  // Transactional notifications (new quotations, awards, messages, reviews). Account emails are always sent.
  emailNotifications: boolean("email_notifications").notNull().default(true),
  // Set for accounts created with a temporary password: the person must choose their own before using the workspace.
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  // The Terms of use / Privacy policy version (src/lib/legal.ts TERMS_VERSION) this person last accepted, and when.
  // History of every acceptance is in terms_acceptances.
  termsVersion: text("terms_version"),
  termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [uniqueIndex("users_email_lower").on(sql`lower(${t.email})`)]);

// Each time a person accepted a version of the Terms of use and Privacy policy: never updated or deleted by the app
// (removed only with the person's account). How: at sign-up, on joining a team, or when asked after a change.
export const termsAcceptances = pgTable("terms_acceptances", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  version: text("version").notNull(),
  method: text("method").notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.version] })]);

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  // web: cookie session; mobile: bearer token for the Printopia app (device is the name the app gave).
  client: text("client").notNull().default("web"),
  device: text("device").notNull().default(""),
  createdAt: created(),
}, (t) => [index("sessions_user").on(t.userId)]);

// Failed sign-ins (web and app), to slow down password guessing. Only recent rows matter; the cron clears old ones.
export const signInFailures = pgTable("sign_in_failures", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  createdAt: created(),
}, (t) => [index("sign_in_failures_email").on(t.email, t.createdAt)]);

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  kind: orgKind("kind").notNull(),
  name: text("name").notNull(),
  location: text("location").notNull().default("Nairobi, Kenya"),
  description: text("description").notNull().default(""),
  services: text("services").array().notNull().default(sql`'{}'::text[]`),
  // Slugs from src/lib/categories.ts (what they do, for browsing); services above are free-text specialities.
  categories: text("categories").array().notNull().default(sql`'{}'::text[]`),
  website: text("website"),
  phone: text("phone"),
  source: recordSource("source").notNull().default("print"),
  // For organizations linked from a partner, e.g. the Industrial Journal company id of a manufacturer.
  externalRef: text("external_ref"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  logoKey: text("logo_key"),
  // Paid plan (lib/plans.ts); free when plan is null or plan_until has passed.
  plan: text("plan"),
  planUntil: date("plan_until"),
  suspendedAt: timestamp("suspended_at", { withTimezone: true }),
  suspendedReason: text("suspended_reason"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("organizations_kind").on(t.kind), uniqueIndex("organizations_external").on(t.source, t.externalRef)]);

export const memberships = pgTable("memberships", {
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: memberRole("role").notNull().default("member"),
  createdAt: created(),
// Each login belongs to exactly one organization (the session acts for it).
}, (t) => [primaryKey({ columns: [t.orgId, t.userId] }), uniqueIndex("memberships_one_org_per_user").on(t.userId)]);

export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  authorUserId: uuid("author_user_id").references(() => users.id, { onDelete: "set null" }),
  kind: postKind("kind").notNull().default("update"),
  body: text("body").notNull(),
  imageKeys: text("image_keys").array().notNull().default(sql`'{}'::text[]`),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("posts_org").on(t.orgId), index("posts_created").on(t.createdAt)]);

export const postReactions = pgTable("post_reactions", {
  postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.postId, t.userId] })]);

export const postComments = pgTable("post_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  postId: uuid("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: created(),
}, (t) => [index("post_comments_post").on(t.postId)]);

// Print jobs, tenders, trade printing and supply requests. Money is integer minor units (cents).
export const opportunities = pgTable("opportunities", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  kind: opportunityKind("kind").notNull(),
  title: text("title").notNull(),
  specifications: text("specifications").notNull(),
  quantity: text("quantity").notNull(),
  location: text("location").notNull(),
  currency: text("currency").notNull().default("KES"),
  budgetMinor: bigint("budget_minor", { mode: "number" }),
  closesOn: date("closes_on").notNull(),
  status: opportunityStatus("status").notNull().default("open"),
  tenderAudience: tenderAudience("tender_audience").notNull().default("printer"),
  visibility: opportunityVisibility("visibility").notNull().default("public"),
  awardedBidId: uuid("awarded_bid_id"),
  // Set by the buyer once the awarded work is delivered; unlocks the review.
  completedAt: timestamp("completed_at", { withTimezone: true }),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  source: recordSource("source").notNull().default("print"),
  externalRef: text("external_ref"),
  createdAt: created(),
}, (t) => [
  index("opportunities_open").on(t.kind, t.status, t.closesOn),
  index("opportunities_org").on(t.orgId),
  uniqueIndex("opportunities_external").on(t.source, t.externalRef),
]);

// A quotation or bid. Private: only the bidding organization and the opportunity's owner may read it.
export const bids = pgTable("bids", {
  id: uuid("id").primaryKey().defaultRandom(),
  opportunityId: uuid("opportunity_id").notNull().references(() => opportunities.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  submittedBy: uuid("submitted_by").references(() => users.id, { onDelete: "set null" }),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  // A supplier's standard price when amount_minor is a promotional price (always higher than the promotion).
  regularAmountMinor: bigint("regular_amount_minor", { mode: "number" }),
  currency: text("currency").notNull(),
  leadTimeDays: integer("lead_time_days").notNull(),
  details: text("details").notNull(),
  status: bidStatus("status").notNull().default("submitted"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [check("bids_promotion_below_regular", sql`${t.regularAmountMinor} is null or (${t.amountMinor} > 0 and ${t.regularAmountMinor} > ${t.amountMinor})`), uniqueIndex("bids_one_per_org").on(t.opportunityId, t.orgId), index("bids_org").on(t.orgId)]);

// Businesses invited to bid on an opportunity (invite-only tenders; an invitation to a public one is a nudge).
export const opportunityInvitations = pgTable("opportunity_invitations", {
  opportunityId: uuid("opportunity_id").notNull().references(() => opportunities.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.opportunityId, t.orgId] }), index("opportunity_invitations_org").on(t.orgId)]);

// A buyer's shortlist of businesses (preferred or prequalified vendors). Private to the buyer's organization.
export const shortlists = pgTable("shortlists", {
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  memberOrgId: uuid("member_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.orgId, t.memberOrgId] })]);

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  // Store fields (suppliers sell on Printopia). A listing without a price is shown but can't be ordered online.
  priceMinor: bigint("price_minor", { mode: "number" }),
  currency: text("currency").notNull().default("KES"),
  unitLabel: text("unit_label").notNull().default("piece"),
  // null: stock not tracked. Otherwise reduced atomically when an order is paid.
  stock: integer("stock"),
  minQty: integer("min_qty").notNull().default(1),
  // Optional retail/wholesale price tiers by size and grade (lib/catalogue.ts); when set they replace price_minor.
  offer: jsonb("offer"),
  photoKey: text("photo_key"),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
}, (t) => [index("products_org").on(t.orgId), check("products_stock", sql`${t.stock} is null or ${t.stock} >= 0`)]);

// A printer's service built on a template (lib/catalog/templates.ts) with its own prices (lib/catalog/pricing.ts).
export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  template: text("template").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  currency: text("currency").notNull().default("KES"),
  pricing: jsonb("pricing").notNull(),
  leadTimeDays: integer("lead_time_days").notNull().default(3),
  // null: the printer doesn't offer design / samples for this service.
  designFeeMinor: bigint("design_fee_minor", { mode: "number" }),
  sampleFeeMinor: bigint("sample_fee_minor", { mode: "number" }),
  photoKey: text("photo_key"),
  active: boolean("active").notNull().default(true),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("services_org").on(t.orgId), index("services_template").on(t.template)]);

// How a seller gets paid: its Paystack subaccount (split payments) and how much it asks up front.
export const sellerSettings = pgTable("seller_settings", {
  orgId: uuid("org_id").primaryKey().references(() => organizations.id, { onDelete: "cascade" }),
  subaccountCode: text("subaccount_code"),
  bankCode: text("bank_code"),
  bankName: text("bank_name"),
  accountLast4: text("account_last4"),
  accountName: text("account_name"),
  // Share of the total the buyer pays when ordering, in basis points: 10000 = full payment up front.
  depositBps: integer("deposit_bps").notNull().default(10000),
  // Delivery the seller offers (lib/orders/delivery.ts): zone × method with a flat fee, or a fee agreed per order.
  deliveryOptions: jsonb("delivery_options").notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [check("seller_deposit", sql`${t.depositBps} between 1000 and 10000`)]);

export const orderKind = pgEnum("order_kind", ["print", "supply"]);
export const orderStatus = pgEnum("order_status", ["awaiting_payment", "in_progress", "awaiting_approval", "in_production", "ready", "dispatched", "completed", "cancelled"]);
export const designMode = pgEnum("design_mode", ["upload", "request", "none"]);
export const orderNumberSeq = pgSequence("order_number_seq", { startWith: 1001 });

// An order from a buyer organization to a seller (a printer's service or a supplier's product). Prices are a
// snapshot computed on the server when the order was placed. Status changes only through lib/orders.
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  number: integer("number").notNull().unique().default(sql`nextval('order_number_seq')`),
  kind: orderKind("kind").notNull(),
  buyerOrgId: uuid("buyer_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  buyerUserId: uuid("buyer_user_id").references(() => users.id, { onDelete: "set null" }),
  sellerOrgId: uuid("seller_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  spec: jsonb("spec").notNull(),
  quantity: integer("quantity").notNull(),
  currency: text("currency").notNull(),
  subtotalMinor: bigint("subtotal_minor", { mode: "number" }).notNull(),
  designFeeMinor: bigint("design_fee_minor", { mode: "number" }).notNull().default(0),
  sampleFeeMinor: bigint("sample_fee_minor", { mode: "number" }).notNull().default(0),
  totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
  paidMinor: bigint("paid_minor", { mode: "number" }).notNull().default(0),
  commissionBps: integer("commission_bps").notNull(),
  depositBps: integer("deposit_bps").notNull(),
  designMode: designMode("design_mode").notNull().default("none"),
  sampleRequested: boolean("sample_requested").notNull().default(false),
  notes: text("notes").notNull().default(""),
  delivery: text("delivery").notNull().default("collect"),
  deliveryAddress: text("delivery_address").notNull().default(""),
  // The seller's delivery option the buyer chose (a snapshot) and its fee, included in total_minor. No commission on it.
  deliveryOption: jsonb("delivery_option"),
  deliveryFeeMinor: bigint("delivery_fee_minor", { mode: "number" }).notNull().default(0),
  // Placed from Print on Demand: the item, and whether it's a single proof copy.
  publicationId: uuid("publication_id").references(() => publications.id, { onDelete: "set null" }),
  proofCopy: boolean("proof_copy").notNull().default(false),
  status: orderStatus("status").notNull().default("awaiting_payment"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => [index("orders_buyer").on(t.buyerOrgId), index("orders_seller").on(t.sellerOrgId),
  check("orders_paid", sql`${t.paidMinor} >= 0 and ${t.paidMinor} <= ${t.totalMinor}`)]);

// What happened on an order, in order: the timeline both sides see. Append-only.
export const orderEvents = pgTable("order_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  actorOrgId: uuid("actor_org_id").references(() => organizations.id, { onDelete: "set null" }),
  actorUserId: uuid("actor_user_id").references(() => users.id, { onDelete: "set null" }),
  type: text("type").notNull(),
  note: text("note").notNull().default(""),
  createdAt: created(),
}, (t) => [index("order_events_order").on(t.orderId)]);

// Design files from the buyer and proofs/sample photos from the seller. Stored in the private FILES bucket and
// served only to the two organizations (and staff) through /orders/files/<id>, always as a download.
export const orderFiles = pgTable("order_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  // Not unique: an order placed from Print on Demand points at the item's stored files (never deleted while in use).
  storageKey: text("storage_key").notNull(),
  createdAt: created(),
}, (t) => [index("order_files_order").on(t.orderId), index("order_files_key").on(t.storageKey)]);

export const orderPaymentStatus = pgEnum("order_payment_status", ["pending", "success", "failed", "abandoned", "mismatch"]);
// Each payment towards an order: online through Paystack (split to the seller's subaccount, Printopia's commission
// deducted), or recorded by the seller as paid directly while online payment isn't switched on.
export const orderPayments = pgTable("order_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  method: text("method").notNull(),
  reference: text("reference").notNull().unique(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  commissionMinor: bigint("commission_minor", { mode: "number" }).notNull().default(0),
  currency: text("currency").notNull(),
  email: text("email"),
  status: orderPaymentStatus("status").notNull().default("pending"),
  providerId: text("provider_id"),
  channel: text("channel"),
  createdAt: created(),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
}, (t) => [index("order_payments_order").on(t.orderId)]);

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  fromOrgId: uuid("from_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  toOrgId: uuid("to_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  senderUserId: uuid("sender_user_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  readAt: timestamp("read_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("messages_to").on(t.toOrgId, t.createdAt), index("messages_from").on(t.fromOrgId, t.createdAt)]);

export const savedItems = pgTable("saved_items", {
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  itemType: savedType("item_type").notNull(),
  itemId: uuid("item_id").notNull(),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.userId, t.itemType, t.itemId] })]);

// One review per completed job, by the buyer, of the business that did the work.
export const reviews = pgTable("reviews", {
  id: uuid("id").primaryKey().defaultRandom(),
  // A review is about one completed opportunity (job or tender) or one completed order.
  opportunityId: uuid("opportunity_id").unique().references(() => opportunities.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").unique().references(() => orders.id, { onDelete: "cascade" }),
  reviewerOrgId: uuid("reviewer_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  revieweeOrgId: uuid("reviewee_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  reviewerUserId: uuid("reviewer_user_id").references(() => users.id, { onDelete: "set null" }),
  rating: integer("rating").notNull(),
  body: text("body").notNull().default(""),
  hiddenAt: timestamp("hidden_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("reviews_reviewee").on(t.revieweeOrgId), check("reviews_rating", sql`${t.rating} between 1 and 5`),
  check("reviews_subject", sql`num_nonnulls(${t.opportunityId}, ${t.orderId}) = 1`)]);

export const emailTokens = pgTable("email_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  purpose: tokenPurpose("purpose").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("email_tokens_user").on(t.userId)]);

export const invitations = pgTable("invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: memberRole("role").notNull().default("member"),
  tokenHash: text("token_hash").notNull().unique(),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("invitations_org").on(t.orgId)]);

// Private files (verification documents). Kept in the database, never in the public bucket; served only to admins.
export const privateFiles = pgTable("private_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  bytes: bytea("bytes").notNull(),
  createdAt: created(),
});

export const verificationRequests = pgTable("verification_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  submittedBy: uuid("submitted_by").references(() => users.id, { onDelete: "set null" }),
  registrationNumber: text("registration_number").notNull(),
  taxPin: text("tax_pin"),
  note: text("note").notNull().default(""),
  documentId: uuid("document_id").references(() => privateFiles.id, { onDelete: "set null" }),
  status: verificationStatus("status").notNull().default("pending"),
  decisionNote: text("decision_note"),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("verification_org").on(t.orgId), uniqueIndex("verification_one_pending").on(t.orgId).where(sql`status = 'pending'`)]);

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  itemType: reportItem("item_type").notNull(),
  itemId: uuid("item_id").notNull(),
  reporterUserId: uuid("reporter_user_id").references(() => users.id, { onDelete: "set null" }),
  reason: text("reason").notNull(),
  status: reportStatus("status").notNull().default("open"),
  handledBy: uuid("handled_by").references(() => users.id, { onDelete: "set null" }),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("reports_open").on(t.status, t.createdAt), uniqueIndex("reports_once").on(t.itemType, t.itemId, t.reporterUserId)]);

// Paystack plan payments. Recorded only after Paystack's verify API confirms them (lib/billing/paystack.ts).
export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  plan: text("plan").notNull(),
  months: integer("months").notNull(),
  reference: text("reference").notNull().unique(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  email: text("email").notNull(),
  status: paymentStatus("status").notNull().default("pending"),
  providerId: text("provider_id"),
  channel: text("channel"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  checkedAt: timestamp("checked_at", { withTimezone: true }),
  createdAt: created(),
}, (t) => [index("payments_org").on(t.orgId)]);

// Notifications to partner platforms (Industrial Journal), delivered by the cron with retries.
export const integrationEvents = pgTable("integration_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  target: text("target").notNull(),
  kind: text("kind").notNull(),
  dedupeKey: text("dedupe_key").notNull().unique(),
  payload: jsonb("payload").notNull(),
  attempts: integer("attempts").notNull().default(0),
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).notNull().defaultNow(),
  deliveredAt: timestamp("delivered_at", { withTimezone: true }),
  lastError: text("last_error"),
  createdAt: created(),
}, (t) => [index("integration_events_due").on(t.deliveredAt, t.nextAttemptAt)]);

// Single-use nonces for signed sign-in links from partners.
export const integrationNonces = pgTable("integration_nonces", {
  nonce: text("nonce").primaryKey(),
  createdAt: created(),
});

// Small admin-editable settings (e.g. plan_prices). Values are JSON.
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Daily profile view counts (an extra on paid plans). Counted from page views by people outside the organization.
export const profileViews = pgTable("profile_views", {
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  views: integer("views").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.orgId, t.day] })]);

// Print on Demand items: an organization's books, booklets, magazines, catalogues, brochures and other page-based prints.
// (isbn is no longer used by the app.)
// The spec uses a page-based ("book") service template, so any printer offering that template can price it.
export const publications = pgTable("publications", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  template: text("template").notNull(),
  title: text("title").notNull(),
  subtitle: text("subtitle").notNull().default(""),
  contributors: text("contributors").notNull().default(""),
  edition: text("edition").notNull().default(""),
  isbn: text("isbn"),
  description: text("description").notNull().default(""),
  // { choices, pages, colour, colourPages }: a Selection without the quantity.
  spec: jsonb("spec").notNull(),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("publications_org").on(t.orgId)]);

// Interior and cover files. Private (FILES bucket). Replacing a file keeps the old object for orders that use it.
export const publicationFiles = pgTable("publication_files", {
  id: uuid("id").primaryKey().defaultRandom(),
  publicationId: uuid("publication_id").notNull().references(() => publications.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(), // interior | cover
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  storageKey: text("storage_key").notNull().unique(),
  current: boolean("current").notNull().default(true),
  createdAt: created(),
}, (t) => [index("publication_files_pub").on(t.publicationId), check("publication_file_purpose", sql`${t.purpose} in ('interior', 'cover')`)]);

// Phones signed in to the Printopia app that accept push notifications (Expo push tokens). Removed on sign-out or
// when Expo reports the token is no longer registered.
export const pushDevices = pgTable("push_devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  platform: text("platform").notNull().default(""),
  createdAt: created(),
}, (t) => [index("push_devices_user").on(t.userId)]);
