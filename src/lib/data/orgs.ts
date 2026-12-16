import "server-only";
import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrgKind } from "@/lib/accounts";

const o = schema.organizations;

/*
 * Reputation, the Fiverr/Upwork way, from our own records only:
 *  - jobs completed: awarded bids whose opportunity the buyer marked completed;
 *  - rating: average of visible reviews (1-5), the number of ratings, and how many different clients gave them.
 * Correlated subqueries name the outer table explicitly ("organizations"."id").
 */
export const jobsCompleted = sql<number>`(select count(*)::int from bids b join opportunities op on op.id = b.opportunity_id
  where b.org_id = "organizations"."id" and b.status = 'awarded' and op.completed_at is not null)`;
const ratingAvg = sql<number | null>`(select round(avg(r.rating)::numeric, 1)::float from reviews r where r.reviewee_org_id = "organizations"."id" and r.hidden_at is null)`;
const ratingCount = sql<number>`(select count(*)::int from reviews r where r.reviewee_org_id = "organizations"."id" and r.hidden_at is null)`;
const raters = sql<number>`(select count(distinct r.reviewer_org_id)::int from reviews r where r.reviewee_org_id = "organizations"."id" and r.hidden_at is null)`;

export const reputationFields = { jobs: jobsCompleted, rating: ratingAvg, ratings: ratingCount, raters };
export type Reputation = { jobs: number; rating: number | null; ratings: number; raters: number };

const active = isNull(o.suspendedAt);

export async function listOrgs({ q, region, kind, kinds }: { q?: string; region?: string; kind?: OrgKind; kinds?: OrgKind[] }) {
  const where = [
    active,
    kind ? eq(o.kind, kind) : kinds ? inArray(o.kind, kinds) : undefined,
    region ? eq(o.location, region) : undefined,
    q ? or(ilike(o.name, `%${q}%`), ilike(o.description, `%${q}%`), sql`array_to_string(${o.services}, ' ') ilike ${`%${q}%`}`) : undefined,
  ].filter(Boolean);
  return db.select({ org: o, ...reputationFields }).from(o).where(and(...where))
    .orderBy(desc(jobsCompleted), sql`${ratingAvg} desc nulls last`, desc(ratingCount), o.name).limit(60);
}

export async function orgBySlug(slug: string) {
  const [row] = await db.select({ org: o, ...reputationFields }).from(o).where(eq(o.slug, slug)).limit(1);
  return row ?? null;
}

/** Visible reviews of an organization, newest first. */
export async function reviewsOf(orgId: string, limit = 20) {
  const r = schema.reviews;
  return db.select({ review: r, reviewer: { name: o.name, slug: o.slug, kind: o.kind }, job: schema.opportunities.title })
    .from(r).innerJoin(o, eq(o.id, r.reviewerOrgId)).innerJoin(schema.opportunities, eq(schema.opportunities.id, r.opportunityId))
    .where(and(eq(r.revieweeOrgId, orgId), isNull(r.hiddenAt))).orderBy(desc(r.createdAt)).limit(limit);
}

/**
 * Top printing businesses: jobs completed on Printopia in the last 180 days, then average rating, then number of
 * ratings. All three come from our own records; nothing is estimated.
 */
export async function topPrinters(limit = 5) {
  const recentJobs = sql<number>`(select count(*)::int from bids b join opportunities op on op.id = b.opportunity_id
    where b.org_id = "organizations"."id" and b.status = 'awarded' and op.completed_at > now() - interval '180 days')`;
  return db.select({ org: o, recentJobs, ...reputationFields }).from(o).where(and(eq(o.kind, "printer"), active))
    .orderBy(desc(recentJobs), sql`${ratingAvg} desc nulls last`, desc(ratingCount), desc(o.createdAt)).limit(limit);
}

/** Organizations on a current paid plan, shown in a labelled "Featured" strip. Never mixed into the rankings. */
export async function featuredOrgs(kinds: OrgKind[], limit = 4) {
  return db.select({ org: o, ...reputationFields }).from(o)
    .where(and(inArray(o.kind, kinds), active, sql`${o.plan} is not null and ${o.planUntil} >= (now() at time zone 'Africa/Nairobi')::date`))
    .orderBy(sql`random()`).limit(limit);
}

export async function suggestedOrgs(viewerOrgId: string | null, limit = 3) {
  const notMe = viewerOrgId ? sql`${o.id} <> ${viewerOrgId}` : undefined;
  return db.select({ org: o }).from(o).where(and(inArray(o.kind, ["printer", "supplier"]), active, notMe))
    .orderBy(desc(jobsCompleted), desc(o.createdAt)).limit(limit);
}
