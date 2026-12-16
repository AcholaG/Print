import { sql } from "drizzle-orm";
import { bigint, boolean, date, index, integer, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

// Account types. Every account acts through an organization: a printing business, a supplier, a corporate client
// (companies, institutions, Industrial Journal manufacturers) or an individual client's personal profile.
export const orgKind = pgEnum("org_kind", ["printer", "supplier", "corporate", "individual"]);
export const memberRole = pgEnum("member_role", ["owner", "admin", "member"]);
// Where a record came from: created on Print, or sent by a partner platform (Industrial Journal).
export const recordSource = pgEnum("record_source", ["print", "industrial_journal"]);
export const opportunityKind = pgEnum("opportunity_kind", ["print_job", "tender", "trade_printing", "supply_request"]);
export const opportunityStatus = pgEnum("opportunity_status", ["open", "closed", "awarded", "cancelled"]);
export const bidStatus = pgEnum("bid_status", ["submitted", "withdrawn", "awarded", "not_selected"]);
export const postKind = pgEnum("post_kind", ["update", "portfolio", "announcement"]);
export const savedType = pgEnum("saved_type", ["post", "opportunity"]);

const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  createdAt: created(),
}, (t) => [uniqueIndex("users_email_lower").on(sql`lower(${t.email})`)]);

export const sessions = pgTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(),
}, (t) => [index("sessions_user").on(t.userId)]);

export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  kind: orgKind("kind").notNull(),
  name: text("name").notNull(),
  location: text("location").notNull().default("Nairobi, Kenya"),
  description: text("description").notNull().default(""),
  services: text("services").array().notNull().default(sql`'{}'::text[]`),
  website: text("website"),
  phone: text("phone"),
  source: recordSource("source").notNull().default("print"),
  // For organizations linked from a partner, e.g. the Industrial Journal company id of a manufacturer.
  externalRef: text("external_ref"),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("organizations_kind").on(t.kind), uniqueIndex("organizations_external").on(t.source, t.externalRef)]);

export const memberships = pgTable("memberships", {
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: memberRole("role").notNull().default("member"),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.orgId, t.userId] }), index("memberships_user").on(t.userId)]);

export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  authorUserId: uuid("author_user_id").references(() => users.id, { onDelete: "set null" }),
  kind: postKind("kind").notNull().default("update"),
  body: text("body").notNull(),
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

export const follows = pgTable("follows", {
  followerOrgId: uuid("follower_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  followedOrgId: uuid("followed_org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  createdAt: created(),
}, (t) => [primaryKey({ columns: [t.followerOrgId, t.followedOrgId] }), index("follows_followed").on(t.followedOrgId)]);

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
  awardedBidId: uuid("awarded_bid_id"),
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
  currency: text("currency").notNull(),
  leadTimeDays: integer("lead_time_days").notNull(),
  details: text("details").notNull(),
  status: bidStatus("status").notNull().default("submitted"),
  createdAt: created(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("bids_one_per_org").on(t.opportunityId, t.orgId), index("bids_org").on(t.orgId)]);

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull(),
  createdAt: created(),
}, (t) => [index("products_org").on(t.orgId)]);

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
