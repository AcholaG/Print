"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireSession } from "@/lib/auth";
import { bookTemplate, type PubSpec } from "@/lib/books";
import { deletePublicationFor, pubDetails, savePublicationFor, uploadPublicationFileFor } from "@/lib/books-data";
import { UserError } from "@/lib/errors";
import { values, type FormState } from "@/lib/forms";
import { gateWrite } from "@/lib/gate";
import { filesFrom } from "@/lib/media";
import { OrderFileError } from "@/lib/orders/files";

const uuid = z.string().uuid();

/** Create or edit a Print on Demand item: name, publisher and the print spec (no prices: printers price it). */
export async function savePublication(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const v = values(form, ["id", "template", "title", "contributors", "edition", "description", "pages", "colour", "colourPages"]);
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked, values: v };
  const t = bookTemplate(v.template);
  if (!t) return { error: "Choose what you’re printing.", values: v };
  const choices: Record<string, string> = {};
  for (const g of t.groups) { const c = String(form.get(`c:${g.id}`) ?? ""); if (c) { choices[g.id] = c; v[`c:${g.id}`] = c; } }
  const colour = v.colour === "colour" || v.colour === "mixed" ? v.colour : "bw";
  const spec: PubSpec = { choices, pages: Number(v.pages), colour, colourPages: colour === "mixed" ? Number(v.colourPages) || 0 : null };
  const d = pubDetails.safeParse(v);
  if (!d.success) return { errors: Object.fromEntries(d.error.issues.map((i) => [String(i.path[0]), i.message])), values: v };
  const id = uuid.safeParse(v.id);
  let pubId: string;
  try { pubId = await savePublicationFor(s, id.success ? id.data : null, { ...d.data, template: t.id, spec }); } catch (e) {
    if (e instanceof UserError) return e.fields ? { errors: e.fields, values: v } : { error: e.message, values: v };
    throw e;
  }
  revalidatePath("/workspace/print-on-demand");
  redirect(`/workspace/print-on-demand/${pubId}?saved=1`);
}

/** Upload (or replace) the interior or cover file. */
export async function uploadPublicationFile(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const id = uuid.safeParse(form.get("publicationId"));
  const purpose = form.get("purpose") === "cover" ? "cover" : "interior";
  if (!id.success) return { error: "That item isn’t in your Print on Demand list." };
  const [file] = filesFrom(form, "file");
  if (!file) return { error: "Choose a file." };
  try { await uploadPublicationFileFor(s, id.data, purpose, file); } catch (e) {
    if (e instanceof UserError || e instanceof OrderFileError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/workspace/print-on-demand/${id.data}`);
  redirect(`/workspace/print-on-demand/${id.data}?uploaded=${purpose}`);
}

/** Delete a Print on Demand item. Orders placed from it keep their files. */
export async function deletePublication(form: FormData) {
  const s = await requireSession();
  const id = uuid.safeParse(form.get("id"));
  if (id.success) await deletePublicationFor(s, id.data);
  revalidatePath("/workspace/print-on-demand");
  redirect("/workspace/print-on-demand");
}
