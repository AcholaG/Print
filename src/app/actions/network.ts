"use server";
import { categoriesFor } from "@/lib/categories";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { canBid, canPost, canPublish, currencies, hasListings, OPPORTUNITY, productCategories, regions, type OpportunityKind } from "@/lib/accounts";
import { emailOk, getSession, requireSession, type Session } from "@/lib/auth";
import { onBidSubmitted } from "@/lib/integrations/events";
import { awardOpportunity, completeAwarded, setOpportunityState } from "@/lib/workflow";
import { notifyInvited, notifyMessage, notifyNewBid, notifyReview } from "@/lib/notify";
import { isInvited } from "@/lib/data/opportunities";
import { canShortlist } from "@/lib/data/shortlists";
import { today } from "@/lib/format";
import { filesFrom, ImageError, removeImages, saveImage, saveImages } from "@/lib/media";
import { currentPlan } from "@/lib/plans";
import { fieldErrors, toMinor, values, type FormState } from "@/lib/forms";

const uuid = z.string().uuid();

/** Writing to the network needs a confirmed email and an organization that isn't suspended. */
function gateWrite(s: Session) {
  if (s.org.suspendedAt) return "This account is suspended. Contact support if you think this is a mistake.";
  if (!emailOk(s)) return "Confirm your email address first: open Account in your workspace to resend the link.";
  return null;
}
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
const opportunitySchema = z.object({
  kind: z.enum(["print_job", "tender", "trade_printing", "supply_request"]),
  title: z.string().trim().min(4, "Enter a title.").max(140),
  specifications: z.string().trim().min(10, "Describe what you need.").max(5000),
  quantity: z.string().trim().min(1, "Enter a quantity.").max(80),
  location: z.enum(regions as [string, ...string[]]),
  currency: z.enum(currencies as [string, ...string[]]),
  budget: z.string().max(20),
  closesOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a closing date."),
});

export async function createOpportunity(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const v = values(form, ["kind", "title", "specifications", "quantity", "location", "currency", "budget", "closesOn"]);
  const p = opportunitySchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  if (!canPost(s.org.kind, p.data.kind)) return { error: `Your account type cannot post a ${OPPORTUNITY[p.data.kind].label.toLowerCase()}.`, values: v };
  if (p.data.closesOn <= today()) return { errors: { closesOn: "Choose a date after today." }, values: v };
  const budgetMinor = p.data.budget.trim() ? toMinor(p.data.budget) : null;
  if (p.data.budget.trim() && budgetMinor === null) return { errors: { budget: "Enter an amount, or leave it empty." }, values: v };
  // Invite-only: tenders from corporate clients, to businesses on their shortlist (at least one).
  const inviteOnly = form.get("visibility") === "invited" && p.data.kind === "tender" && canShortlist(s.org.kind);
  const invite = form.getAll("invite").map(String).filter((x) => uuid.safeParse(x).success);
  if (inviteOnly && !invite.length) return { errors: { invite: "Choose at least one business from your shortlist to invite." }, values: { ...v, visibility: "invited" } };
  const values_ = {
    orgId: s.org.id, createdBy: s.user.id, kind: p.data.kind, title: p.data.title, specifications: p.data.specifications,
    quantity: p.data.quantity, location: p.data.location, currency: p.data.currency, budgetMinor, closesOn: p.data.closesOn,
    visibility: inviteOnly ? "invited" as const : "public" as const,
  };
  let invited: string[] = [];
  const id = await db.transaction(async (tx) => {
    const [row] = await tx.insert(schema.opportunities).values(values_).returning({ id: schema.opportunities.id });
    if (invite.length && p.data.kind === "tender" && canShortlist(s.org.kind)) {
      // Only businesses on this organization's own shortlist (active printers) can be invited.
      invited = ((await tx.execute(sql`insert into opportunity_invitations (opportunity_id, org_id, invited_by)
        select ${row.id}, sl.member_org_id, ${s.user.id} from shortlists sl
          join organizations m on m.id = sl.member_org_id and m.kind = 'printer' and m.suspended_at is null
        where sl.org_id = ${s.org.id} and sl.member_org_id in (${sql.join(invite.map((x) => sql`${x}`), sql`, `)})
        on conflict do nothing returning org_id`)).rows as { org_id: string }[]).map((r) => r.org_id);
      if (inviteOnly && !invited.length) throw new NoInvitees();
    }
    return row.id;
  }).catch((e) => { if (e instanceof NoInvitees) return null; throw e; });
  if (!id) return { errors: { invite: "None of those businesses is on your shortlist any more. Choose again." }, values: { ...v, visibility: "invited" } };
  if (invited.length) notifyInvited({ id, title: p.data.title, closesOn: p.data.closesOn }, s.org.name, invited);
  revalidatePath("/", "layout");
  redirect(`/workspace/requests/${id}?created=1`);
}

class NoInvitees extends Error {}

const bidSchema = z.object({
  amount: z.string().min(1, "Enter your price."),
  leadTimeDays: z.coerce.number().int("Whole days.").min(1, "At least one day.").max(365),
  details: z.string().trim().min(5, "Add your specifications and terms.").max(3000),
});

export async function submitBid(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const opportunityId = uuid.parse(form.get("opportunityId"));
  const v = values(form, ["amount", "leadTimeDays", "details"]);
  const p = bidSchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const amountMinor = toMinor(p.data.amount);
  if (!amountMinor) return { errors: { amount: "Enter a price above zero." }, values: v };
  const [o] = await db.select().from(schema.opportunities).where(eq(schema.opportunities.id, opportunityId)).limit(1);
  if (!o || o.status !== "open" || o.closesOn < today()) return { error: "This opportunity is no longer taking quotations." };
  if (o.orgId === s.org.id) return { error: "You cannot quote on your own request." };
  if (!canBid(s.org.kind, o.kind as OpportunityKind)) return { error: "Your account type cannot quote on this." };
  if (o.visibility === "invited" && !(await isInvited(o.id, s.org.id))) return { error: "This tender is by invitation only." };
  // One bid per organization; resubmitting replaces it while the opportunity is open.
  const [saved] = await db.insert(schema.bids).values({ opportunityId, orgId: s.org.id, submittedBy: s.user.id, amountMinor, currency: o.currency, leadTimeDays: p.data.leadTimeDays, details: p.data.details })
    .onConflictDoUpdate({ target: [schema.bids.opportunityId, schema.bids.orgId], set: { amountMinor, leadTimeDays: p.data.leadTimeDays, details: p.data.details, status: "submitted", submittedBy: s.user.id, updatedAt: new Date() } })
    .returning({ id: schema.bids.id, inserted: sql<boolean>`(xmax = 0)` });
  if (saved?.inserted) { notifyNewBid(o, s.org.name); await onBidSubmitted(o, saved.id); }
  revalidatePath(`/opportunities/${opportunityId}`);
  redirect(`/opportunities/${opportunityId}?sent=1`);
}

export async function withdrawBid(form: FormData) {
  const s = await requireSession();
  const opportunityId = uuid.parse(form.get("opportunityId"));
  await db.update(schema.bids).set({ status: "withdrawn", updatedAt: new Date() })
    .where(and(eq(schema.bids.opportunityId, opportunityId), eq(schema.bids.orgId, s.org.id), eq(schema.bids.status, "submitted")));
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

const reviewSchema = z.object({ rating: z.coerce.number().int().min(1, "Choose a rating.").max(5), body: z.string().trim().max(2000) });

/** One review per completed job, by the buyer, of the business that was awarded it. A single statement does the checks. */
export async function submitReview(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const id = uuid.safeParse(form.get("id"));
  const v = values(form, ["rating", "body"]);
  const p = reviewSchema.safeParse({ ...v, rating: v.rating || 0 });
  if (!id.success) return { error: "Unknown job." };
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const rows = await db.execute(sql`
    insert into reviews (opportunity_id, reviewer_org_id, reviewee_org_id, reviewer_user_id, rating, body)
    select o.id, o.org_id, b.org_id, ${s.user.id}, ${p.data.rating}, ${p.data.body}
    from opportunities o join bids b on b.id = o.awarded_bid_id
    where o.id = ${id.data} and o.org_id = ${s.org.id} and o.status = 'awarded' and o.completed_at is not null
    on conflict (opportunity_id) do nothing
    returning reviewee_org_id, (select title from opportunities where id = ${id.data}) as title`);
  if (!rows.rows.length) return { error: "This job can't be reviewed: it isn't completed, or it already has a review." };
  const r = rows.rows[0] as { reviewee_org_id: string; title: string };
  notifyReview(r.reviewee_org_id, s.org.name, p.data.rating, r.title);
  revalidatePath("/", "layout");
  redirect(`/workspace/requests/${id.data}?reviewed=1`);
}

// ---- Products and messages -----------------------------------------------------------------------------------------
const productSchema = z.object({ title: z.string().trim().min(2, "Enter a name.").max(120), category: z.enum(productCategories as [string, ...string[]]), description: z.string().trim().min(5, "Describe it.").max(1500) });

export async function createProduct(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (!hasListings(s.org.kind)) return { error: "Only printing businesses and suppliers list products and services." };
  const v = values(form, ["title", "category", "description"]);
  const p = productSchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  await db.insert(schema.products).values({ orgId: s.org.id, ...p.data });
  revalidatePath("/suppliers");
  redirect("/workspace/listings");
}

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const v = values(form, ["to", "body"]);
  const to = uuid.safeParse(v.to);
  const body = v.body.trim();
  if (!to.success) return { errors: { to: "Choose who to write to." }, values: v };
  if (!body) return { errors: { body: "Write a message." }, values: v };
  if (to.data === s.org.id) return { errors: { to: "Choose another organization." }, values: v };
  await db.insert(schema.messages).values({ fromOrgId: s.org.id, toOrgId: to.data, senderUserId: s.user.id, body: body.slice(0, 5000) });
  notifyMessage(to.data, s.org.name);
  revalidatePath("/messages");
  redirect("/messages?sent=1");
}
