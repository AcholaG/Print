import { z } from "zod";
import { apiSession, apiWriter, notFound, readJson, route, uuidParam } from "@/lib/api/http";
import { pubSpecSchema, specLines } from "@/lib/books";
import { deletePublicationFor, publicationFor, publicationOrders, pubDetails, savePublicationFor } from "@/lib/books-data";

export const dynamic = "force-dynamic";

/** GET: one item: spec (with readable lines), current files (download paths need the Authorization header) and its orders. */
export const GET = route<{ id: string }>(async (_, { id }) => {
  const s = await apiSession();
  const pub = await publicationFor(uuidParam(id, "That item"), s.org.id);
  if (!pub) throw notFound("That item");
  const p = pub.publication;
  const orders = await publicationOrders(p.id, s.org.id);
  return {
    item: { id: p.id, name: p.title, publisher: p.contributors, version: p.edition, notes: p.description, type: p.template, typeName: pub.template.name, spec: pub.spec, specLines: specLines(pub.template, pub.spec), updatedAt: p.updatedAt },
    template: pub.template,
    files: pub.files.map((f) => ({ id: f.id, purpose: f.purpose, filename: f.filename, sizeBytes: f.sizeBytes, createdAt: f.createdAt, download: `/workspace/print-on-demand/files/${f.id}` })),
    orders: orders.map((o) => ({ id: o.id, number: o.number, title: o.title, status: o.status, totalMinor: o.totalMinor, currency: o.currency, proofCopy: o.proofCopy, seller: o.seller, createdAt: o.createdAt })),
  };
});

/** PUT { type, name, publisher?, version?, notes?, spec } */
export const PUT = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ type: z.string().max(60), name: z.string(), publisher: z.string().optional(), version: z.string().optional(), notes: z.string().optional(), spec: pubSpecSchema }));
  const d = pubDetails.parse({ title: b.name, contributors: b.publisher ?? "", edition: b.version ?? "", description: b.notes ?? "" });
  return { id: await savePublicationFor(s, uuidParam(id, "That item"), { ...d, template: b.type, spec: b.spec }) };
});

/** DELETE: orders placed from it keep their files. */
export const DELETE = route<{ id: string }>(async (_, { id }) => {
  const s = await apiWriter();
  if (!(await deletePublicationFor(s, uuidParam(id, "That item")))) throw notFound("That item");
  return { ok: true };
});
