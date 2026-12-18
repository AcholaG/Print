import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { bookTemplate, proofPricing, pubSpecSchema, selectionFor, type PubSpec } from "@/lib/books";
import { listServices } from "@/lib/catalog/data";
import { priceOf, PriceError } from "@/lib/catalog/pricing";
import { z } from "zod";
import { bookTemplate as tpl, specProblem, type PubSpec as Spec } from "@/lib/books";
import { UserError } from "@/lib/errors";
import { storeOrderFile } from "@/lib/orders/files";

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

// ---- Writing (website actions and the app's API) ---------------------------------------------------------------------

export const pubDetails = z.object({
  title: z.string().trim().min(1, "Enter a name.").max(200),
  contributors: z.string().trim().max(300).default(""),
  edition: z.string().trim().max(60).default(""),
  description: z.string().trim().max(4000).default(""),
});

/** Create (id null) or update a Print on Demand item. Returns its id. */
export async function savePublicationFor(s: { org: { id: string }; user: { id: string } }, id: string | null, input: z.infer<typeof pubDetails> & { template: string; spec: Spec }) {
  const t = tpl(input.template);
  if (!t) throw new UserError("Choose what you’re printing.", { template: "Choose what you’re printing." });
  const problem = Number.isInteger(input.spec.pages) && input.spec.pages > 0 ? specProblem(t, input.spec) : "Enter the number of pages.";
  if (problem) throw new UserError(problem, { spec: problem });
  const d = pubDetails.parse(input);
  const row = { ...d, template: t.id, spec: input.spec, updatedAt: new Date() };
  if (id) {
    const done = await db.update(P).set(row).where(and(eq(P.id, id), eq(P.orgId, s.org.id))).returning({ id: P.id });
    if (!done.length) throw new UserError("That item isn’t in your Print on Demand list.", undefined, 404);
    return done[0].id;
  }
  const [made] = await db.insert(P).values({ ...row, orgId: s.org.id, createdBy: s.user.id }).returning({ id: P.id });
  return made.id;
}

/** Upload (or replace) the interior or cover file. The old file stays stored for orders that already use it. */
export async function uploadPublicationFileFor(s: { org: { id: string } }, publicationId: string, purpose: "interior" | "cover", file: File) {
  const pub = await publicationFor(publicationId, s.org.id);
  if (!pub) throw new UserError("That item isn’t in your Print on Demand list.", undefined, 404);
  const stored = await storeOrderFile(pub.publication.id, file);
  await db.transaction(async (tx) => {
    await tx.update(F).set({ current: false }).where(and(eq(F.publicationId, pub.publication.id), eq(F.purpose, purpose)));
    await tx.insert(F).values({ publicationId: pub.publication.id, purpose, filename: stored.filename, mimeType: stored.mime, sizeBytes: stored.size, storageKey: stored.key });
    await tx.update(P).set({ updatedAt: new Date() }).where(eq(P.id, pub.publication.id));
  });
}

export async function deletePublicationFor(s: { org: { id: string } }, id: string) {
  const done = await db.delete(P).where(and(eq(P.id, id), eq(P.orgId, s.org.id))).returning({ id: P.id });
  return done.length > 0;
}
