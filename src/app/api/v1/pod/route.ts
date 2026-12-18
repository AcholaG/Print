import { z } from "zod";
import { apiSession, apiWriter, readJson, route } from "@/lib/api/http";
import { BOOK_TEMPLATES, pubSpecSchema } from "@/lib/books";
import { listPublications, pubDetails, savePublicationFor } from "@/lib/books-data";

export const dynamic = "force-dynamic";

/** GET: this organization's Print on Demand items, and the product types (page-based templates) available. */
export const GET = route(async () => {
  const s = await apiSession();
  const rows = await listPublications(s.org.id);
  return {
    types: BOOK_TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description })),
    items: rows.map((r) => ({ id: r.publication.id, name: r.publication.title, publisher: r.publication.contributors, version: r.publication.edition, type: r.publication.template, typeName: r.template?.name ?? r.publication.template, files: r.files, updatedAt: r.publication.updatedAt })),
  };
});

/** POST { type, name, publisher?, version?, notes?, spec: { choices, pages, colour, colourPages } } → { id } */
export const POST = route(async (req) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ type: z.string().max(60), name: z.string(), publisher: z.string().optional(), version: z.string().optional(), notes: z.string().optional(), spec: pubSpecSchema }));
  const d = pubDetails.parse({ title: b.name, contributors: b.publisher ?? "", edition: b.version ?? "", description: b.notes ?? "" });
  return { id: await savePublicationFor(s, null, { ...d, template: b.type, spec: b.spec }) };
});
