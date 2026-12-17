import "server-only";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OpportunityKind, OrgKind } from "@/lib/accounts";
import { today } from "@/lib/format";
import { reputationFields } from "./orgs";

// Queries for the Discover home page. Everything is a count or a row from our own tables; nothing is estimated.
const o = schema.organizations;
const op = schema.opportunities;

/** Active printing businesses and suppliers, for the trust bar (shown only once the numbers mean something). */
export async function businessCounts(): Promise<{ printers: number; suppliers: number }> {
  const [r] = (await db.execute(sql`select count(*) filter (where kind = 'printer')::int as printers,
    count(*) filter (where kind = 'supplier')::int as suppliers from organizations where suspended_at is null`)).rows as { printers: number; suppliers: number }[];
  return r ?? { printers: 0, suppliers: 0 };
}

/** Open, visible opportunities per kind (the same rules as listOpen). */
export async function openCounts(): Promise<Record<OpportunityKind, number>> {
  const rows = await db.select({ kind: op.kind, n: sql<number>`count(*)::int` }).from(op).innerJoin(o, eq(o.id, op.orgId))
    .where(and(eq(op.status, "open"), gte(op.closesOn, today()), isNull(op.hiddenAt), isNull(o.suspendedAt), eq(op.visibility, "public"))).groupBy(op.kind);
  const out = { print_job: 0, tender: 0, trade_printing: 0, supply_request: 0 };
  for (const r of rows) out[r.kind] = r.n;
  return out;
}

/** How many active companies list each category. */
export async function categoryCounts(): Promise<Record<string, number>> {
  const rows = (await db.execute(sql`select c as slug, count(*)::int as n from organizations, unnest(categories) c
    where suspended_at is null group by c`)).rows as { slug: string; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.slug, r.n]));
}

/** Printing businesses: verified first (most recently verified), then completed profiles, then the newest. */
export async function companiesToDiscover(limit = 6) {
  return db.select({ org: o, ...reputationFields }).from(o)
    .where(and(eq(o.kind, "printer"), isNull(o.suspendedAt)))
    .orderBy(sql`${o.verifiedAt} desc nulls last`, sql`(${o.description} <> '' and cardinality(${o.categories}) > 0) desc`, desc(o.createdAt)).limit(limit);
}

/** Recent feed posts that have photos, for the showcase grid. */
export async function showcase(limit = 6) {
  return db.select({ id: schema.posts.id, kind: schema.posts.kind, body: schema.posts.body, image: sql<string>`${schema.posts.imageKeys}[1]`, author: { name: o.name, slug: o.slug, kind: o.kind } })
    .from(schema.posts).innerJoin(o, eq(o.id, schema.posts.orgId))
    .where(and(isNull(schema.posts.hiddenAt), isNull(o.suspendedAt), sql`cardinality(${schema.posts.imageKeys}) > 0`))
    .orderBy(desc(schema.posts.createdAt)).limit(limit);
}

/** A few numbers for the signed-in strip: what needs the organization's attention. */
export async function activityFor(orgId: string, kind: OrgKind): Promise<{ one: string; many: string; value: number; href: string }[]> {
  if (kind === "corporate" || kind === "individual") {
    const [r] = (await db.execute(sql`select
      (select count(*)::int from opportunities where org_id = ${orgId} and status = 'open' and closes_on >= ${today()}) as open,
      (select count(*)::int from bids b join opportunities p on p.id = b.opportunity_id
        where p.org_id = ${orgId} and p.status in ('open', 'closed') and b.status = 'submitted') as waiting,
      (select count(*)::int from opportunities p where p.org_id = ${orgId} and p.completed_at is not null
        and not exists (select 1 from reviews r where r.opportunity_id = p.id)) as to_rate`)).rows as { open: number; waiting: number; to_rate: number }[];
    return [
      { one: "open request", many: "open requests", value: r.open, href: "/workspace/requests" },
      { one: "quotation to review", many: "quotations to review", value: r.waiting, href: "/workspace/requests" },
      { one: "completed job to rate", many: "completed jobs to rate", value: r.to_rate, href: "/workspace/requests" },
    ];
  }
  const kinds: OpportunityKind[] = kind === "supplier" ? ["supply_request"] : kind === "printer" ? ["print_job", "tender", "trade_printing"] : [];
  if (!kinds.length) return [];
  const [r] = (await db.execute(sql`select
    (select count(*)::int from opportunities p join organizations w on w.id = p.org_id
      where p.kind in (${sql.join(kinds.map((k) => sql`${k}`), sql`, `)}) and p.status = 'open' and p.closes_on >= ${today()}
        and p.hidden_at is null and w.suspended_at is null and p.org_id <> ${orgId}
        and (p.visibility = 'public' or exists (select 1 from opportunity_invitations i where i.opportunity_id = p.id and i.org_id = ${orgId}))
        and not exists (select 1 from bids b where b.opportunity_id = p.id and b.org_id = ${orgId})) as new_ops,
    (select count(*)::int from bids where org_id = ${orgId} and status = 'submitted') as in_play`)).rows as { new_ops: number; in_play: number }[];
  return [
    kind === "supplier"
      ? { one: "supply request you could quote", many: "supply requests you could quote", value: r.new_ops, href: "/suppliers?tab=requests" }
      : { one: "job or tender you could bid on", many: "jobs and tenders you could bid on", value: r.new_ops, href: "/jobs" },
    { one: "bid awaiting a decision", many: "bids awaiting a decision", value: r.in_play, href: "/workspace/quotes" },
  ];
}
