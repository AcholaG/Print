import "server-only";
import { and, desc, eq, gte, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { bidKindsFor, type OpportunityKind, type OrgKind, type TenderAudience } from "@/lib/accounts";
import { today } from "@/lib/format";

const op = schema.opportunities;
const org = schema.organizations;
const reviewed = sql<boolean>`exists (select 1 from reviews r where r.opportunity_id = "opportunities"."id")`;
/** Visible on the public network: not hidden by moderation, owner not suspended. */
const visible = and(isNull(op.hiddenAt), isNull(org.suspendedAt));
/** Invited to this opportunity (correlated on the outer "opportunities" row). */
const invitedSql = (orgId: string) => sql<boolean>`exists (select 1 from opportunity_invitations i where i.opportunity_id = "opportunities"."id" and i.org_id = ${orgId})`;
const bidCount = sql<number>`(select count(*)::int from bids b where b.opportunity_id = "opportunities"."id" and b.status <> 'withdrawn')`;

/** Open opportunities whose closing date has not passed. */
export async function listOpen({ kinds, q, region, tenderAudience, limit = 50 }: { kinds?: OpportunityKind[]; tenderAudience?: TenderAudience; q?: string; region?: string; limit?: number }) {
  const where = and(
    eq(op.status, "open"), gte(op.closesOn, today()), visible, eq(op.visibility, "public"),
    kinds ? inArray(op.kind, kinds) : undefined,
    tenderAudience ? eq(op.tenderAudience, tenderAudience) : undefined,
    region ? eq(op.location, region) : undefined,
    q ? or(ilike(op.title, `%${q}%`), ilike(op.specifications, `%${q}%`), ilike(org.name, `%${q}%`)) : undefined,
  );
  return db.select({ op, owner: { id: org.id, name: org.name, slug: org.slug, kind: org.kind, source: org.source } })
    .from(op).innerJoin(org, eq(org.id, op.orgId)).where(where).orderBy(desc(op.createdAt)).limit(limit);
}

export async function opportunity(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select({ op, owner: { id: org.id, name: org.name, slug: org.slug, kind: org.kind, source: org.source, suspendedAt: org.suspendedAt } })
    .from(op).innerJoin(org, eq(org.id, op.orgId)).where(eq(op.id, id)).limit(1);
  return row ?? null;
}

export const isOpen = (o: { status: string; closesOn: string }) => o.status === "open" && o.closesOn >= today();

export async function postedBy(orgId: string) {
  return db.select({ op, bids: bidCount, reviewed }).from(op).where(eq(op.orgId, orgId)).orderBy(desc(op.createdAt));
}

/** All bids on an opportunity: only ever called for its owner. */
export async function bidsForOwner(opportunityId: string, ownerOrgId: string) {
  return db.select({ bid: schema.bids, bidder: { name: org.name, slug: org.slug } })
    .from(schema.bids).innerJoin(op, eq(op.id, schema.bids.opportunityId)).innerJoin(org, eq(org.id, schema.bids.orgId))
    .where(and(eq(schema.bids.opportunityId, opportunityId), eq(op.orgId, ownerOrgId), sql`${schema.bids.status} <> 'withdrawn'`))
    .orderBy(schema.bids.amountMinor);
}

export async function ownBid(opportunityId: string, orgId: string) {
  const [row] = await db.select().from(schema.bids).where(and(eq(schema.bids.opportunityId, opportunityId), eq(schema.bids.orgId, orgId))).limit(1);
  return row ?? null;
}

export async function bidsBy(orgId: string) {
  return db.select({ bid: schema.bids, op: { id: op.id, title: op.title, kind: op.kind, status: op.status, closesOn: op.closesOn, completedAt: op.completedAt }, owner: { name: org.name, slug: org.slug } })
    .from(schema.bids).innerJoin(op, eq(op.id, schema.bids.opportunityId)).innerJoin(org, eq(org.id, op.orgId))
    .where(eq(schema.bids.orgId, orgId)).orderBy(desc(schema.bids.createdAt));
}

/** Open opportunities this organization could bid on and has not yet: public ones, and invite-only ones it was invited to. Invitations first. */
export async function matchedFor(orgId: string, kind: OrgKind, limit = 5) {
  const kinds = bidKindsFor(kind);
  if (!kinds.length) return [];
  const invited = invitedSql(orgId);
  return db.select({ op, owner: { name: org.name, slug: org.slug }, invited }).from(op).innerJoin(org, eq(org.id, op.orgId))
    .where(and(eq(op.status, "open"), gte(op.closesOn, today()), visible, inArray(op.kind, kinds), sql`${op.orgId} <> ${orgId}`,
      or(eq(op.visibility, "public"), invited),
      or(sql`${op.kind} <> 'tender'`, eq(op.tenderAudience, kind === "supplier" ? "supplier" : "printer")),
      sql`not exists (select 1 from bids b where b.opportunity_id = "opportunities"."id" and b.org_id = ${orgId})`))
    .orderBy(desc(invited), op.closesOn).limit(limit);
}

/**
 * Whether this viewer may see an opportunity at all. Public ones: everyone. Invite-only ones: the owner, the invited
 * businesses and Printopia staff; to anyone else they don't exist (404), so titles and specifications never leak.
 */
export async function canView(o: { id: string; orgId: string; visibility: "public" | "invited" }, viewer: { orgId: string; isAdmin: boolean } | null) {
  if (o.visibility === "public") return true;
  if (!viewer) return false;
  if (viewer.orgId === o.orgId || viewer.isAdmin) return true;
  return isInvited(o.id, viewer.orgId);
}

export async function isInvited(opportunityId: string, orgId: string) {
  const [row] = await db.select({ x: sql`1` }).from(schema.opportunityInvitations)
    .where(and(eq(schema.opportunityInvitations.opportunityId, opportunityId), eq(schema.opportunityInvitations.orgId, orgId))).limit(1);
  return !!row;
}

/** The businesses invited to an opportunity, for its owner: whether each has answered (never the amounts here). */
export async function invitationsFor(opportunityId: string) {
  return db.select({ org: { id: org.id, name: org.name, slug: org.slug, location: org.location }, invitedAt: schema.opportunityInvitations.createdAt,
    answered: sql<boolean>`exists (select 1 from bids b where b.opportunity_id = ${opportunityId} and b.org_id = "organizations"."id" and b.status <> 'withdrawn')` })
    .from(schema.opportunityInvitations).innerJoin(org, eq(org.id, schema.opportunityInvitations.orgId))
    .where(eq(schema.opportunityInvitations.opportunityId, opportunityId)).orderBy(org.name);
}

/** The review left on a completed opportunity, if any. */
export async function reviewFor(opportunityId: string) {
  const [row] = await db.select().from(schema.reviews).where(eq(schema.reviews.opportunityId, opportunityId)).limit(1);
  return row ?? null;
}
