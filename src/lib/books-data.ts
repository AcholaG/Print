import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { bookTemplate, proofPricing, pubSpecSchema, selectionFor, type PubSpec } from "@/lib/books";
import { listServices } from "@/lib/catalog/data";
import { priceOf, PriceError } from "@/lib/catalog/pricing";

const P = schema.publications, F = schema.publicationFiles;

export async function listPublications(orgId: string) {
  const pubs = await db.select().from(P).where(eq(P.orgId, orgId)).orderBy(desc(P.updatedAt)).limit(200);
  const files = pubs.length ? await db.select({ publicationId: F.publicationId, purpose: F.purpose }).from(F).where(and(inArray(F.publicationId, pubs.map((p) => p.id)), eq(F.current, true))) : [];
  return pubs.map((p) => ({ publication: p, template: bookTemplate(p.template), files: files.filter((f) => f.publicationId === p.id).map((f) => f.purpose) }));
}

/** One of the organization's publications, with its current files and parsed spec. */
export async function publicationFor(id: string, orgId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [pub] = await db.select().from(P).where(and(eq(P.id, id), eq(P.orgId, orgId))).limit(1);
  const template = pub ? bookTemplate(pub.template) : null;
  const spec = pubSpecSchema.safeParse(pub?.spec);
  if (!pub || !template || !spec.success) return null;
  const files = await db.select().from(F).where(and(eq(F.publicationId, id), eq(F.current, true))).orderBy(F.purpose);
  return { publication: pub, template, spec: spec.data, files };
}

export async function serviceTemplate(serviceId: string) {
  const [row] = await db.select({ template: schema.services.template }).from(schema.services).where(eq(schema.services.id, serviceId)).limit(1);
  return row?.template ?? null;
}

/** Every printer offering this kind of product, priced for the publication: the run of `quantity` and a proof copy. */
export async function comparePrices(template: string, spec: PubSpec, quantity: number) {
  const rows = await listServices({ template, limit: 60 });
  const priced = rows.map((r) => {
    let total: number | null = null, problem: string | null = null, proof: number | null = null;
    try { total = priceOf(r.template, r.pricing, selectionFor(spec, quantity)).totalMinor; } catch (e) { if (!(e instanceof PriceError)) throw e; problem = e.message; }
    if (r.service.sampleFeeMinor != null) {
      try { proof = priceOf(r.template, proofPricing(r.pricing), selectionFor(spec, 1)).totalMinor; } catch (e) { if (!(e instanceof PriceError)) throw e; }
    }
    return { ...r, total, problem, proof };
  });
  // Cheapest first; printers who can't price it last.
  return priced.sort((a, b) => (a.total == null ? 1 : 0) - (b.total == null ? 1 : 0) || a.service.currency.localeCompare(b.service.currency) || (a.total ?? 0) - (b.total ?? 0));
}

/** Orders placed from a publication (proofs and print runs). */
export async function publicationOrders(publicationId: string, orgId: string) {
  return db.select({ id: schema.orders.id, number: schema.orders.number, title: schema.orders.title, status: schema.orders.status, totalMinor: schema.orders.totalMinor, currency: schema.orders.currency, proofCopy: schema.orders.proofCopy, createdAt: schema.orders.createdAt, seller: schema.organizations.name })
    .from(schema.orders).innerJoin(schema.organizations, eq(schema.organizations.id, schema.orders.sellerOrgId))
    .where(and(eq(schema.orders.publicationId, publicationId), eq(schema.orders.buyerOrgId, orgId))).orderBy(desc(schema.orders.createdAt)).limit(50);
}
