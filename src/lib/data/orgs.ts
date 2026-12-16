import "server-only";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrgKind } from "@/lib/accounts";

const o = schema.organizations;
// Counts as correlated subqueries name the outer table explicitly ("organizations"."id").
const followers = sql<number>`(select count(*)::int from follows f where f.followed_org_id = "organizations"."id")`;
const awards = sql<number>`(select count(*)::int from bids b where b.org_id = "organizations"."id" and b.status = 'awarded')`;

export async function listOrgs({ q, region, kind, kinds }: { q?: string; region?: string; kind?: OrgKind; kinds?: OrgKind[] }) {
  const where = [
    kind ? eq(o.kind, kind) : kinds ? inArray(o.kind, kinds) : undefined,
    region ? eq(o.location, region) : undefined,
    q ? or(ilike(o.name, `%${q}%`), ilike(o.description, `%${q}%`), sql`array_to_string(${o.services}, ' ') ilike ${`%${q}%`}`) : undefined,
  ].filter(Boolean);
  return db.select({ org: o, followers, awards }).from(o).where(and(...where)).orderBy(desc(awards), desc(followers), o.name).limit(60);
}

export async function orgBySlug(slug: string) {
  const [row] = await db.select({ org: o, followers, awards }).from(o).where(eq(o.slug, slug)).limit(1);
  return row ?? null;
}

export async function isFollowing(followerOrgId: string, followedOrgId: string) {
  const [row] = await db.select({ x: sql`1` }).from(schema.follows)
    .where(and(eq(schema.follows.followerOrgId, followerOrgId), eq(schema.follows.followedOrgId, followedOrgId))).limit(1);
  return !!row;
}

export async function followingIds(orgId: string) {
  const rows = await db.select({ id: schema.follows.followedOrgId }).from(schema.follows).where(eq(schema.follows.followerOrgId, orgId));
  return new Set(rows.map((r) => r.id));
}

/**
 * Top printing businesses, from our own records only: contracts awarded on Print in the last 180 days, then
 * followers. No ratings until reviews exist.
 */
export async function topPrinters(limit = 5) {
  const recentAwards = sql<number>`(select count(*)::int from bids b where b.org_id = "organizations"."id" and b.status = 'awarded' and b.updated_at > now() - interval '180 days')`;
  return db.select({ org: o, awards: recentAwards, followers }).from(o).where(eq(o.kind, "printer"))
    .orderBy(desc(recentAwards), desc(followers), desc(o.createdAt)).limit(limit);
}

export async function suggestedOrgs(viewerOrgId: string | null, limit = 3) {
  const notMe = viewerOrgId ? sql`${o.id} <> ${viewerOrgId} and not exists (select 1 from follows f where f.follower_org_id = ${viewerOrgId} and f.followed_org_id = "organizations"."id")` : undefined;
  return db.select({ org: o }).from(o).where(and(inArray(o.kind, ["printer", "supplier", "corporate"]), notMe)).orderBy(desc(followers)).limit(limit);
}
