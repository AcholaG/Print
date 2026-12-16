import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { currencies, regions } from "@/lib/accounts";
import { slugify, today } from "@/lib/format";
import { IJ_SOURCE, verify } from "./sign";

/**
 * Industrial Journal (IJ) integration, Printopia side. IJ manufacturers post tenders to Printopia's printing businesses;
 * bidding happens on Printopia. IJ can show the bids and award from its own Workspace (through this signed API), and
 * each manufacturer also has a linked Printopia procurement portal (signed single-use sign-in links).
 *
 * Every request is signed with IJ_SHARED_SECRET (lib/integrations/sign.ts, the scheme of IJ's lib/dgl-sign.ts).
 * Records from IJ carry source = 'industrial_journal' and IJ's reference in external_ref.
 */
export const ijSecret = () => process.env.IJ_SHARED_SECRET?.trim() ?? "";
export const ijEnabled = () => ijSecret().length >= 32;

export type Signed = { body: string; json: unknown };

/** Check the signature; returns the parsed body, or a response to send back. */
export async function readSigned(req: Request): Promise<Signed | NextResponse> {
  if (!ijEnabled()) return NextResponse.json({ error: "integration not configured" }, { status: 503 });
  const url = new URL(req.url);
  const body = req.method === "GET" ? "" : await req.text();
  if (req.headers.get("x-dgl-source") !== IJ_SOURCE) return NextResponse.json({ error: "unknown source" }, { status: 401 });
  const ok = verify(ijSecret(), { timestamp: req.headers.get("x-dgl-timestamp"), signature: req.headers.get("x-dgl-signature") }, req.method, url.pathname + url.search, body);
  if (!ok) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  if (!body) return { body, json: null };
  try { return { body, json: JSON.parse(body) }; } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }
}

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

const ref = z.string().trim().min(1).max(100).regex(/^[\w.:-]+$/, "letters, digits, . : _ - only");
export const manufacturerSchema = z.object({
  ref,
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(80).optional(),
  description: z.string().trim().max(1500).optional(),
  website: z.string().trim().max(200).regex(/^https?:\/\/\S+$/).optional(),
});
export const tenderSchema = z.object({
  tender_ref: ref,
  manufacturer: manufacturerSchema,
  title: z.string().trim().min(5).max(140),
  specifications: z.string().trim().min(20).max(8000),
  quantity: z.string().trim().min(1).max(80),
  location: z.string().trim().max(80),
  currency: z.enum(currencies as [string, ...string[]]).default("KES"),
  budget_minor: z.number().int().positive().max(1e13).nullable().optional(),
  closes_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const regionOr = (v?: string) => (v && (regions as string[]).includes(v) ? v : "Nairobi, Kenya");

/** The Printopia organization for an IJ manufacturer (a corporate client), created on first use. */
export async function upsertManufacturer(m: z.infer<typeof manufacturerSchema>) {
  const o = schema.organizations;
  const [existing] = await db.select({ id: o.id, slug: o.slug, suspendedAt: o.suspendedAt }).from(o)
    .where(and(eq(o.source, "industrial_journal"), eq(o.externalRef, m.ref))).limit(1);
  if (existing) {
    await db.update(o).set({ name: m.name, ...(m.website ? { website: m.website } : {}), updatedAt: new Date() }).where(eq(o.id, existing.id));
    return existing;
  }
  const base = slugify(m.name);
  const slug = `${base}-${m.ref.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 8) || "ij"}`;
  const [row] = await db.insert(o).values({ slug, kind: "corporate", name: m.name, location: regionOr(m.location), description: m.description ?? "", website: m.website ?? null, source: "industrial_journal", externalRef: m.ref })
    .onConflictDoUpdate({ target: [o.source, o.externalRef], set: { name: m.name } })
    .returning({ id: o.id, slug: o.slug, suspendedAt: o.suspendedAt });
  return row;
}

/** An IJ tender's opportunity, with its owner organization. */
export async function tenderByRef(tenderRef: string) {
  const [row] = await db.select().from(schema.opportunities)
    .where(and(eq(schema.opportunities.source, "industrial_journal"), eq(schema.opportunities.externalRef, tenderRef))).limit(1);
  return row ?? null;
}

/** Create the tender, or update it while it is still open with no bids. Idempotent on tender_ref. */
export async function upsertTender(t: z.infer<typeof tenderSchema>) {
  if (t.closes_on <= today()) return { error: "closes_on must be after today" as const };
  const org = await upsertManufacturer(t.manufacturer);
  if (org.suspendedAt) return { error: "manufacturer account is suspended" as const };
  const values = { title: t.title, specifications: t.specifications, quantity: t.quantity, location: regionOr(t.location), currency: t.currency, budgetMinor: t.budget_minor ?? null, closesOn: t.closes_on };
  const existing = await tenderByRef(t.tender_ref);
  if (existing) {
    if (existing.orgId !== org.id) return { error: "tender_ref belongs to another manufacturer" as const };
    const updated = await db.update(schema.opportunities).set(values)
      .where(and(eq(schema.opportunities.id, existing.id), eq(schema.opportunities.status, "open"), sql`not exists (select 1 from bids b where b.opportunity_id = ${existing.id})`))
      .returning({ id: schema.opportunities.id });
    return { id: existing.id, created: false, updated: updated.length > 0 };
  }
  const [row] = await db.insert(schema.opportunities).values({ ...values, orgId: org.id, kind: "tender", source: "industrial_journal", externalRef: t.tender_ref })
    .onConflictDoNothing().returning({ id: schema.opportunities.id });
  if (!row) return { id: (await tenderByRef(t.tender_ref))!.id, created: false, updated: false };
  return { id: row.id, created: true, updated: false };
}

/** Everything IJ needs to show a tender's bids. IJ acts for the manufacturer that owns the tender. */
export async function tenderView(tenderRef: string) {
  const op = await tenderByRef(tenderRef);
  if (!op) return null;
  const o = schema.organizations;
  const bids = await db.select({
    id: schema.bids.id, status: schema.bids.status, amount_minor: schema.bids.amountMinor, currency: schema.bids.currency,
    lead_time_days: schema.bids.leadTimeDays, details: schema.bids.details, submitted_at: schema.bids.createdAt, updated_at: schema.bids.updatedAt,
    bidder: { name: o.name, slug: o.slug, location: o.location, verified_at: o.verifiedAt },
    jobs_completed: sql<number>`(select count(*)::int from bids b2 join opportunities op2 on op2.id = b2.opportunity_id where b2.org_id = "organizations"."id" and b2.status = 'awarded' and op2.completed_at is not null)`,
    rating: sql<number | null>`(select round(avg(r.rating)::numeric, 1)::float from reviews r where r.reviewee_org_id = "organizations"."id" and r.hidden_at is null)`,
    ratings: sql<number>`(select count(*)::int from reviews r where r.reviewee_org_id = "organizations"."id" and r.hidden_at is null)`,
  }).from(schema.bids).innerJoin(o, eq(o.id, schema.bids.orgId))
    .where(and(eq(schema.bids.opportunityId, op.id), sql`${schema.bids.status} <> 'withdrawn'`)).orderBy(schema.bids.amountMinor);
  return {
    tender_ref: tenderRef, opportunity_id: op.id, status: op.completedAt ? "completed" : op.status, closes_on: op.closesOn,
    awarded_bid_id: op.awardedBidId, completed_at: op.completedAt, owner_org_id: op.orgId,
    bids: bids.map((b) => ({ ...b, bidder_url: `/companies/${b.bidder.slug}` })),
  };
}
