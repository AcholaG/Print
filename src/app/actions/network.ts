"use server";
import { categoriesFor } from "@/lib/categories";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { canPublish, regions } from "@/lib/accounts";
import { getSession, requireSession } from "@/lib/auth";
import { gateWrite } from "@/lib/gate";
import { awardOpportunity, completeAwarded, setOpportunityState } from "@/lib/workflow";
import { filesFrom, ImageError, removeImages, saveImage, saveImages } from "@/lib/media";
import { currentPlan } from "@/lib/plans";
import { fieldErrors, priceMinor, toMinor, values, type FormState } from "@/lib/forms";
import { UserError } from "@/lib/errors";
import { opportunityInput, placeBid, postOpportunity, reviewJob, sendOrgMessage, withdrawOwnBid } from "@/lib/opportunities-write";

const uuid = z.string().uuid();

const back = (form: FormData, fallback: string) => {
  const to = String(form.get("back") ?? "");
  return to.startsWith("/") && !to.startsWith("//") ? to : fallback;
};

// ---- Profile ---------------------------------------------------------------------------------------------------
const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter a name.").max(120),
  location: z.enum(regions as [string, ...string[]]),
  description: z.string().trim().max(1500),
  services: z.string().max(600),
  website: z.string().trim().max(200).refine((v) => !v || /^https?:\/\/\S+\.\S+/.test(v), "Start the website with https://"),
  phone: z.string().trim().max(40),
});

export async function updateProfile(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.role === "member") return { error: "Only an owner or admin can edit the profile." };
  const v = values(form, ["name", "location", "description", "services", "website", "phone"]);
  const p = profileSchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const allowed = new Set(categoriesFor(s.org.kind).map((c) => c.slug));
  const categories = [...new Set(form.getAll("categories").map(String))].filter((c) => allowed.has(c));
  await db.update(schema.organizations).set({
    name: p.data.name, location: p.data.location, description: p.data.description, categories,
    services: p.data.services.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 20),
    website: p.data.website || null, phone: p.data.phone || null, updatedAt: new Date(),
  }).where(eq(schema.organizations.id, s.org.id));
  revalidatePath("/", "layout");
  redirect("/workspace?saved=profile");
}

/** Upload or remove the organization's logo (owner or admin). */
export async function updateLogo(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.role === "member") return { error: "Only an owner or admin can change the logo." };
  const old = s.org.logoKey;
  if (form.get("remove") === "1") {
    await db.update(schema.organizations).set({ logoKey: null, updatedAt: new Date() }).where(eq(schema.organizations.id, s.org.id));
  } else {
    const [file] = filesFrom(form, "logo");
    if (!file) return { errors: { logo: "Choose an image." } };
    let key: string;
    try { key = await saveImage(file, "logos"); } catch (e) {
      if (e instanceof ImageError) return { errors: { logo: e.message } };
      throw e;
    }
    await db.update(schema.organizations).set({ logoKey: key, updatedAt: new Date() }).where(eq(schema.organizations.id, s.org.id));
  }
  if (old) await removeImages([old]);
  revalidatePath("/", "layout");
  return { values: { saved: "1" } };
}

// ---- Feed ------------------------------------------------------------------------------------------------------
const postSchema = z.object({ kind: z.enum(["update", "portfolio", "announcement"]), body: z.string().trim().min(1, "Write something.").max(3000) });

export async function createPost(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!canPublish(s.org.kind)) return { error: "Feed posts are for business accounts. You can like and comment." };
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const v = values(form, ["kind", "body"]);
  const p = postSchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const files = filesFrom(form, "photos");
  const limit = currentPlan(s.org).photosPerPost;
  if (files.length > limit) return { errors: { photos: `Up to ${limit} photos per post on your plan.` }, values: v };
  let imageKeys: string[] = [];
  try { imageKeys = await saveImages(files, "posts"); } catch (e) {
    if (e instanceof ImageError) return { errors: { photos: e.message }, values: v };
    throw e;
  }
  await db.insert(schema.posts).values({ orgId: s.org.id, authorUserId: s.user.id, kind: p.data.kind, body: p.data.body, imageKeys });
  revalidatePath("/feed");
  redirect("/feed");
}

export async function toggleReaction(form: FormData) {
  const s = await getSession();
  if (!s) redirect("/sign-in");
  const postId = uuid.parse(form.get("postId"));
  const removed = await db.delete(schema.postReactions).where(and(eq(schema.postReactions.postId, postId), eq(schema.postReactions.userId, s.user.id))).returning();
  if (!removed.length) await db.insert(schema.postReactions).values({ postId, userId: s.user.id }).onConflictDoNothing();
  revalidatePath(back(form, "/feed"));
}

export async function addComment(form: FormData) {
  const s = await getSession();
  if (!s) redirect("/sign-in");
  const postId = uuid.parse(form.get("postId"));
  const body = String(form.get("body") ?? "").trim().slice(0, 1000);
  if (body) await db.insert(schema.postComments).values({ postId, orgId: s.org.id, userId: s.user.id, body });
  revalidatePath(back(form, "/feed"));
}

export async function toggleSave(form: FormData) {
  const s = await getSession();
  if (!s) redirect("/sign-in");
  const itemId = uuid.parse(form.get("itemId"));
  const itemType = z.enum(["post", "opportunity"]).parse(form.get("itemType"));
  const where = and(eq(schema.savedItems.userId, s.user.id), eq(schema.savedItems.itemType, itemType), eq(schema.savedItems.itemId, itemId));
  const removed = await db.delete(schema.savedItems).where(where).returning();
  if (!removed.length) await db.insert(schema.savedItems).values({ userId: s.user.id, itemType, itemId }).onConflictDoNothing();
  revalidatePath(back(form, "/saved"));
}

// ---- Opportunities and bids --------------------------------------------------------------------------------------
// The checks live in lib/opportunities-write.ts (shared with the app's API); these actions read the form and redirect.
const fail = (e: unknown, v: Record<string, string>): FormState => {
  if (e instanceof UserError) return e.fields ? { errors: e.fields, values: v } : { error: e.message, values: v };
  throw e;
};

export async function createOpportunity(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const v = values(form, ["kind", "tenderAudience", "title", "specifications", "quantity", "location", "currency", "budget", "closesOn"]);
  const p = opportunityInput.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const budgetMinor = v.budget.trim() ? toMinor(v.budget) : null;
  if (v.budget.trim() && budgetMinor === null) return { errors: { budget: "Enter an amount, or leave it empty." }, values: v };
  const inviteOnly = form.get("visibility") === "invited";
  let id: string;
  try {
    id = await postOpportunity(s, { ...p.data, budgetMinor, inviteOnly, invite: form.getAll("invite").map(String) });
  } catch (e) { return fail(e, inviteOnly ? { ...v, visibility: "invited" } : v); }
  revalidatePath("/", "layout");
  redirect(`/workspace/requests/${id}?created=1`);
}

export async function submitBid(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const opportunityId = uuid.parse(form.get("opportunityId"));
  const v = values(form, ["amount", "promotionalAmount", "leadTimeDays", "details"]);
  if (!v.amount.trim()) return { errors: { amount: "Enter your price." }, values: v };
  const standard = priceMinor(v.amount);
  if (!standard) return { errors: { amount: "Enter a positive price with up to two decimal places." }, values: v };
  const promo = v.promotionalAmount.trim() ? priceMinor(v.promotionalAmount) ?? -1 : null;
  try {
    await placeBid(s, opportunityId, { standardMinor: standard, promotionalMinor: promo, leadTimeDays: Number(v.leadTimeDays), details: v.details });
  } catch (e) { return fail(e, v); }
  revalidatePath(`/opportunities/${opportunityId}`);
  redirect(`/opportunities/${opportunityId}?sent=1`);
}

export async function withdrawBid(form: FormData) {
  const s = await requireSession();
  const opportunityId = uuid.parse(form.get("opportunityId"));
  await withdrawOwnBid(s, opportunityId);
  revalidatePath(`/opportunities/${opportunityId}`);
}

export async function setOpportunityStatus(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("id"));
  await setOpportunityState(id, s.org.id, z.enum(["open", "closed", "cancelled"]).parse(form.get("status")));
  revalidatePath(`/workspace/requests/${id}`);
}

export async function awardBid(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("id"));
  await awardOpportunity(id, s.org.id, uuid.parse(form.get("bidId")));
  revalidatePath(`/workspace/requests/${id}`);
  redirect(`/workspace/requests/${id}?awarded=1`);
}

/** The buyer confirms delivery. Only completed jobs count towards the business's record and can be reviewed. */
export async function completeOpportunity(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("id"));
  await completeAwarded(id, s.org.id);
  revalidatePath(`/workspace/requests/${id}`);
  redirect(`/workspace/requests/${id}?completed=1#review`);
}

/** One review per completed job, by the buyer, of the business that was awarded it. */
export async function submitReview(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const id = uuid.safeParse(form.get("id"));
  const v = values(form, ["rating", "body"]);
  if (!id.success) return { error: "Unknown job." };
  try { await reviewJob(s, id.data, Number(v.rating) || 0, v.body); } catch (e) { return fail(e, v); }
  revalidatePath("/", "layout");
  redirect(`/workspace/requests/${id.data}?reviewed=1`);
}

// ---- Messages ----------------------------------------------------------------------------------------------------
export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const v = values(form, ["to", "body"]);
  const to = uuid.safeParse(v.to);
  const body = v.body.trim();
  if (!to.success) return { errors: { to: "Choose who to write to." }, values: v };
  if (!body) return { errors: { body: "Write a message." }, values: v };
  try { await sendOrgMessage(s, to.data, body); } catch (e) { return fail(e, v); }
  revalidatePath("/messages");
  redirect("/messages?sent=1");
}
