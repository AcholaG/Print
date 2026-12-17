"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { bookTemplate, normaliseIsbn, specProblem, type PubSpec } from "@/lib/books";
import { publicationFor } from "@/lib/books-data";
import { values, type FormState } from "@/lib/forms";
import { gateWrite } from "@/lib/gate";
import { filesFrom } from "@/lib/media";
import { OrderFileError, storeOrderFile } from "@/lib/orders/files";

const uuid = z.string().uuid();
const details = z.object({
  title: z.string().trim().min(1, "Enter the title.").max(200),
  subtitle: z.string().trim().max(200),
  contributors: z.string().trim().max(300),
  edition: z.string().trim().max(60),
  description: z.string().trim().max(4000),
});

/** Create or edit a publication on the bookshelf: details, ISBN and the print spec (no prices: printers price it). */
export async function savePublication(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const v = values(form, ["id", "template", "title", "subtitle", "contributors", "edition", "isbn", "description", "pages", "colour", "colourPages"]);
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked, values: v };
  const t = bookTemplate(v.template);
  if (!t) return { error: "Choose what you’re printing.", values: v };
  const d = details.safeParse(v);
  const errors: Record<string, string> = d.success ? {} : Object.fromEntries(d.error.issues.map((i) => [String(i.path[0]), i.message]));
  const isbn = v.isbn.trim() ? normaliseIsbn(v.isbn) : null;
  if (v.isbn.trim() && !isbn) errors.isbn = "That isn’t a valid ISBN-10 or ISBN-13 (check the digits).";
  const choices: Record<string, string> = {};
  for (const g of t.groups) { const c = String(form.get(`c:${g.id}`) ?? ""); if (c) { choices[g.id] = c; v[`c:${g.id}`] = c; } }
  const colour = v.colour === "colour" || v.colour === "mixed" ? v.colour : "bw";
  const spec: PubSpec = { choices, pages: Number(v.pages), colour, colourPages: colour === "mixed" ? Number(v.colourPages) || 0 : null };
  const problem = Number.isInteger(spec.pages) && spec.pages > 0 ? specProblem(t, spec) : "Enter the number of pages.";
  if (problem) errors.spec = problem;
  if (Object.keys(errors).length || !d.success) return { errors, values: v };
  const row = { ...d.data, template: t.id, isbn, spec, updatedAt: new Date() };
  const id = uuid.safeParse(v.id);
  let pubId: string;
  if (id.success) {
    const done = await db.update(schema.publications).set(row).where(and(eq(schema.publications.id, id.data), eq(schema.publications.orgId, s.org.id))).returning({ id: schema.publications.id });
    if (!done.length) return { error: "That publication isn’t on your bookshelf." };
    pubId = done[0].id;
  } else {
    const [made] = await db.insert(schema.publications).values({ ...row, orgId: s.org.id, createdBy: s.user.id }).returning({ id: schema.publications.id });
    pubId = made.id;
  }
  revalidatePath("/workspace/books");
  redirect(`/workspace/books/${pubId}?saved=1`);
}

/** Upload (or replace) the interior or cover file. The old file stays stored for orders that already use it. */
export async function uploadPublicationFile(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const id = uuid.safeParse(form.get("publicationId"));
  const purpose = form.get("purpose") === "cover" ? "cover" : "interior";
  const pub = id.success ? await publicationFor(id.data, s.org.id) : null;
  if (!pub) return { error: "That publication isn’t on your bookshelf." };
  const [file] = filesFrom(form, "file");
  if (!file) return { error: "Choose a file." };
  let stored;
  try { stored = await storeOrderFile(pub.publication.id, file); } catch (e) { if (e instanceof OrderFileError) return { error: e.message }; throw e; }
  await db.transaction(async (tx) => {
    await tx.update(schema.publicationFiles).set({ current: false }).where(and(eq(schema.publicationFiles.publicationId, pub.publication.id), eq(schema.publicationFiles.purpose, purpose)));
    await tx.insert(schema.publicationFiles).values({ publicationId: pub.publication.id, purpose, filename: stored.filename, mimeType: stored.mime, sizeBytes: stored.size, storageKey: stored.key });
    await tx.update(schema.publications).set({ updatedAt: new Date() }).where(eq(schema.publications.id, pub.publication.id));
  });
  revalidatePath(`/workspace/books/${pub.publication.id}`);
  redirect(`/workspace/books/${pub.publication.id}?uploaded=${purpose}`);
}

/** Remove a publication from the bookshelf. Orders placed from it keep their files. */
export async function deletePublication(form: FormData) {
  const s = await requireSession();
  const id = uuid.safeParse(form.get("id"));
  if (id.success) await db.delete(schema.publications).where(and(eq(schema.publications.id, id.data), eq(schema.publications.orgId, s.org.id)));
  revalidatePath("/workspace/books");
  redirect("/workspace/books");
}
