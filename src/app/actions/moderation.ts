"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailOk, requireAdmin, requireSession } from "@/lib/auth";
import { fieldErrors, type FormState } from "@/lib/forms";
import { filesFrom } from "@/lib/media";
import { notifyVerification } from "@/lib/notify";
import { DocumentError, storeDocument } from "@/lib/private-files";

const uuid = z.string().uuid();

// ---- Business verification (requested by an owner or admin; decided by Printopia staff) -----------------------------------
const verifySchema = z.object({
  registrationNumber: z.string().trim().min(3, "Enter the registration number.").max(60),
  taxPin: z.string().trim().max(30),
  note: z.string().trim().max(1000),
});

export async function requestVerification(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.org.kind === "individual") return { error: "Verification is for businesses and organizations." };
  if (s.role === "member") return { error: "Only an owner or admin can request verification." };
  if (!emailOk(s)) return { error: "Confirm your email address first." };
  if (s.org.verifiedAt) return { error: "This organization is already verified." };
  const v = { registrationNumber: String(form.get("registrationNumber") ?? ""), taxPin: String(form.get("taxPin") ?? ""), note: String(form.get("note") ?? "") };
  const p = verifySchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const [file] = filesFrom(form, "document");
  if (!file) return { errors: { document: "Attach the registration certificate." }, values: v };
  let documentId: string;
  try { documentId = await storeDocument(s.org.id, file); } catch (e) {
    if (e instanceof DocumentError) return { errors: { document: e.message }, values: v };
    throw e;
  }
  const inserted = await db.insert(schema.verificationRequests).values({ orgId: s.org.id, submittedBy: s.user.id, ...p.data, taxPin: p.data.taxPin || null, documentId })
    .onConflictDoNothing().returning({ id: schema.verificationRequests.id });
  if (!inserted.length) {
    await db.delete(schema.privateFiles).where(eq(schema.privateFiles.id, documentId));
    return { error: "A request is already waiting for review." };
  }
  revalidatePath("/workspace/verification");
  redirect("/workspace/verification?sent=1");
}

/** Approve or reject a pending request. One statement decides it and (on approval) marks the organization verified. */
export async function decideVerification(form: FormData) {
  const s = await requireAdmin();
  const id = uuid.parse(form.get("id"));
  const approve = form.get("decision") === "approve";
  const note = String(form.get("note") ?? "").trim().slice(0, 1000) || null;
  const res = await db.execute(sql`
    with d as (
      update verification_requests set status = ${approve ? "approved" : "rejected"}, decision_note = ${note}, decided_by = ${s.user.id}, decided_at = now()
      where id = ${id} and status = 'pending' returning org_id
    ), o as (
      update organizations set verified_at = now(), updated_at = now() where ${approve} and id in (select org_id from d) returning id
    )
    select org_id from d`);
  const orgId = (res.rows[0] as { org_id: string } | undefined)?.org_id;
  if (orgId) notifyVerification(orgId, approve, note);
  revalidatePath("/admin/verification");
  revalidatePath("/", "layout");
}

export async function revokeVerification(form: FormData) {
  await requireAdmin();
  const orgId = uuid.parse(form.get("orgId"));
  await db.update(schema.organizations).set({ verifiedAt: null, updatedAt: new Date() }).where(eq(schema.organizations.id, orgId));
  revalidatePath("/", "layout");
}

// ---- Reports from users ------------------------------------------------------------------------------------------
const reportSchema = z.object({
  itemType: z.enum(["post", "opportunity", "review", "organization"]),
  itemId: uuid,
  reason: z.enum(["spam", "fraud", "offensive", "fake", "other"]),
  detail: z.string().trim().max(1000),
});

export async function reportItem(form: FormData) {
  const s = await requireSession();
  const p = reportSchema.parse({ itemType: form.get("itemType"), itemId: form.get("itemId"), reason: form.get("reason"), detail: String(form.get("detail") ?? "") });
  await db.insert(schema.reports).values({ itemType: p.itemType, itemId: p.itemId, reporterUserId: s.user.id, reason: p.detail ? `${p.reason}: ${p.detail}` : p.reason })
    .onConflictDoNothing();
  const back = String(form.get("back") ?? "/");
  redirect(`${back.startsWith("/") && !back.startsWith("//") ? back.split("?")[0] : "/"}?reported=1`);
}

// ---- Admin moderation --------------------------------------------------------------------------------------------
const TABLE = { post: schema.posts, opportunity: schema.opportunities, review: schema.reviews } as const;

/** Hide or show a post, opportunity or review. Hiding also closes the open reports about it. */
export async function setHidden(form: FormData) {
  const s = await requireAdmin();
  const itemType = z.enum(["post", "opportunity", "review"]).parse(form.get("itemType"));
  const itemId = uuid.parse(form.get("itemId"));
  const hide = form.get("hide") === "1";
  const t = TABLE[itemType];
  await db.update(t).set({ hiddenAt: hide ? new Date() : null }).where(eq(t.id, itemId));
  if (hide) await db.update(schema.reports).set({ status: "actioned", handledBy: s.user.id, handledAt: new Date() })
    .where(and(eq(schema.reports.itemType, itemType), eq(schema.reports.itemId, itemId), eq(schema.reports.status, "open")));
  revalidatePath("/", "layout");
}

export async function dismissReport(form: FormData) {
  const s = await requireAdmin();
  await db.update(schema.reports).set({ status: "dismissed", handledBy: s.user.id, handledAt: new Date() })
    .where(and(eq(schema.reports.id, uuid.parse(form.get("id"))), eq(schema.reports.status, "open")));
  revalidatePath("/admin/reports");
}

/** Suspend: the organization disappears from the network, can't post, quote or message, and its sessions stay valid. */
export async function setSuspended(form: FormData) {
  const s = await requireAdmin();
  const orgId = uuid.parse(form.get("orgId"));
  const suspend = form.get("suspend") === "1";
  const reason = String(form.get("reason") ?? "").trim().slice(0, 500) || null;
  await db.update(schema.organizations).set(suspend ? { suspendedAt: new Date(), suspendedReason: reason } : { suspendedAt: null, suspendedReason: null })
    .where(eq(schema.organizations.id, orgId));
  if (suspend) await db.update(schema.reports).set({ status: "actioned", handledBy: s.user.id, handledAt: new Date() })
    .where(and(eq(schema.reports.itemType, "organization"), eq(schema.reports.itemId, orgId), eq(schema.reports.status, "open")));
  revalidatePath("/", "layout");
}
