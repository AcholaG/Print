"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireSession, type Session } from "@/lib/auth";
import { BillingError } from "@/lib/billing/paystack";
import { selectionSchema } from "@/lib/catalog/pricing";
import { money } from "@/lib/format";
import { priceMinor, type FormState } from "@/lib/forms";
import { deliveryOptionSchema, type DeliveryOption } from "@/lib/orders/delivery";
import { gateWrite } from "@/lib/gate";
import { filesFrom } from "@/lib/media";
import { notifyOrder } from "@/lib/notify";
import { OrderFileError } from "@/lib/orders/files";
import { addFiles, commissionBps, OrderError, placePrintOrder, placeSupplyOrder, step, type Status } from "@/lib/orders/orders";
import { recordOfflinePayment, saveDeposit, savePayoutAccount, startOrderPayment } from "@/lib/orders/payments";
import { canManage } from "@/lib/team";
import { selectionFor } from "@/lib/books";
import { publicationFor, serviceTemplate } from "@/lib/books-data";

const uuid = z.string().uuid();
const text = (form: FormData, name: string, max = 2000) => String(form.get(name) ?? "").trim().slice(0, max);
function delivery(form: FormData) {
  // "collect", "deliver" (seller has no options: cost agreed) or "opt:<id>" (one of the seller's delivery options).
  const raw = String(form.get("delivery") ?? "collect");
  const d = raw === "collect" ? "collect" as const : "deliver" as const;
  return { delivery: d, optionId: raw.startsWith("opt:") ? raw.slice(4) : undefined, address: d === "deliver" ? text(form, "address", 500) : "", notes: text(form, "notes") };
}

async function orderRow(id: string) {
  const [o] = await db.select({ id: schema.orders.id, number: schema.orders.number, title: schema.orders.title, buyerOrgId: schema.orders.buyerOrgId, sellerOrgId: schema.orders.sellerOrgId, totalMinor: schema.orders.totalMinor, paidMinor: schema.orders.paidMinor, depositBps: schema.orders.depositBps, currency: schema.orders.currency })
    .from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  return o ?? null;
}

// ---- Placing orders -------------------------------------------------------------------------------------------------
export async function placeServiceOrder(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const serviceId = uuid.safeParse(form.get("serviceId"));
  let sel;
  try { sel = selectionSchema.parse(JSON.parse(String(form.get("selection") ?? "{}"))); } catch { return { error: "Choose the options again." }; }
  if (!serviceId.success) return { error: "This service isn't available." };
  const design = form.get("design") === "request" ? "request" as const : "upload" as const;
  const d = delivery(form);
  if (d.delivery === "deliver" && d.address.length < 5) return { errors: { address: "Enter the delivery address." } };
  let placed;
  try {
    placed = await placePrintOrder(s, serviceId.data, sel, { ...d, design, sample: form.get("sample") === "1", files: design === "upload" ? filesFrom(form, "designFiles") : [] });
  } catch (e) {
    if (e instanceof OrderError || e instanceof OrderFileError) return { error: e.message };
    throw e;
  }
  const o = await orderRow(placed.id);
  if (o) notifyOrder(o.sellerOrgId, o, "New order placed", "The buyer will pay next; you’ll be told when the payment is in.");
  redirect(`/workspace/orders/${placed.id}?placed=1`);
}

export async function placeProductOrder(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const productId = uuid.safeParse(form.get("productId"));
  const qty = Number(form.get("quantity"));
  if (!productId.success) return { error: "This product isn't available." };
  const d = delivery(form);
  if (d.delivery === "deliver" && d.address.length < 5) return { errors: { address: "Enter the delivery address." } };
  let placed;
  try { placed = await placeSupplyOrder(s, productId.data, qty, { ...d, variant: String(form.get("variant") ?? "") }); } catch (e) { if (e instanceof OrderError) return { error: e.message }; throw e; }
  const o = await orderRow(placed.id);
  if (o) notifyOrder(o.sellerOrgId, o, "New order placed", "The buyer will pay next; you’ll be told when the payment is in.");
  redirect(`/workspace/orders/${placed.id}?placed=1`);
}

// ---- Paying ---------------------------------------------------------------------------------------------------------
export async function payOrder(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  let url: string;
  try { url = await startOrderPayment(s, id); } catch (e) {
    if (e instanceof BillingError) redirect(`/workspace/orders/${id}?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
  redirect(url);
}

export async function markPaidOffline(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  try { await recordOfflinePayment(s, id); } catch (e) {
    if (e instanceof BillingError) redirect(`/workspace/orders/${id}?error=${encodeURIComponent(e.message)}`);
    throw e;
  }
  const o = await orderRow(id);
  if (o) notifyOrder(o.buyerOrgId, o, "Payment recorded", "The seller recorded your payment.");
  revalidatePath(`/workspace/orders/${id}`);
  redirect(`/workspace/orders/${id}`);
}

// ---- Steps ----------------------------------------------------------------------------------------------------------
type StepDef = { as: "buyer" | "seller"; from: Status[]; to: Status; type: string; tell: "buyer" | "seller"; what: string; when?: ReturnType<typeof sql> };
const STEPS: Record<string, StepDef> = {
  // Seller: no design or sample to approve -> straight to production.
  start: { as: "seller", from: ["in_progress"], to: "in_production", type: "production", tell: "buyer", what: "Production started", when: sql`kind = 'print' and design_mode <> 'request' and not sample_requested` },
  approve: { as: "buyer", from: ["awaiting_approval"], to: "in_production", type: "approved", tell: "seller", what: "Approved for production" },
  changes: { as: "buyer", from: ["awaiting_approval"], to: "in_progress", type: "changes", tell: "seller", what: "Changes requested" },
  ready: { as: "seller", from: ["in_production"], to: "ready", type: "ready", tell: "buyer", what: "Your order is ready" },
  // Hand over only when fully paid. Supply orders go straight from preparing to dispatched.
  dispatch: { as: "seller", from: ["ready", "in_progress"], to: "dispatched", type: "dispatched", tell: "buyer", what: "Dispatched", when: sql`paid_minor >= total_minor and (kind = 'supply' or status = 'ready')` },
  received: { as: "buyer", from: ["dispatched"], to: "completed", type: "completed", tell: "seller", what: "Order received" },
  cancelBuyer: { as: "buyer", from: ["awaiting_payment"], to: "cancelled", type: "cancelled", tell: "seller", what: "Order cancelled" },
  cancelSeller: { as: "seller", from: ["awaiting_payment", "in_progress", "awaiting_approval"], to: "cancelled", type: "cancelled", tell: "buyer", what: "Order cancelled" },
};

export async function orderStep(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  const def = STEPS[String(form.get("step"))];
  if (!def) redirect(`/workspace/orders/${id}`);
  const blocked = gateWrite(s);
  if (blocked) redirect(`/workspace/orders/${id}?error=${encodeURIComponent(blocked)}`);
  const note = text(form, "note", 1000);
  if (def.type === "changes" && !note) redirect(`/workspace/orders/${id}?error=${encodeURIComponent("Say what should change.")}`);
  const o = await orderRow(id);
  const refund = def.type === "cancelled" && o && o.paidMinor > 0 ? ` Refund due: ${money(o.currency, o.paidMinor)}.` : "";
  const ok = await step(s, id, { ...def, note: (note + refund).trim() });
  if (!ok) redirect(`/workspace/orders/${id}?error=${encodeURIComponent(def.type === "dispatched" ? "Hand the order over once it’s fully paid." : "That step isn’t available now.")}`);
  if (o) notifyOrder(def.tell === "buyer" ? o.buyerOrgId : o.sellerOrgId, o, def.what, note || undefined);
  revalidatePath(`/workspace/orders/${id}`);
  redirect(`/workspace/orders/${id}`);
}

/** Seller sends a design proof or sample photos for approval; buyer adds more artwork. */
export async function orderFiles(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const o = await orderRow(id);
  if (!o || (o.buyerOrgId !== s.org.id && o.sellerOrgId !== s.org.id)) return { error: "Not your order." };
  const files = filesFrom(form, "files");
  const note = text(form, "note", 1000);
  const seller = o.sellerOrgId === s.org.id;
  if (!files.length) return { error: "Choose at least one file." };
  try {
    if (seller) {
      // A proof moves the order to the buyer for approval, in the same request.
      await addFiles(s, id, "proof", files, note);
      const ok = await step(s, id, { as: "seller", from: ["in_progress"], to: "awaiting_approval", type: "proof_sent", note, when: sql`kind = 'print'` });
      notifyOrder(o.buyerOrgId, o, ok ? "Proof ready for your approval" : "New file from the printer", note || undefined);
    } else {
      await addFiles(s, id, "design", files, note);
      notifyOrder(o.sellerOrgId, o, "New design file from the buyer", note || undefined);
    }
  } catch (e) { if (e instanceof OrderFileError) return { error: e.message }; throw e; }
  revalidatePath(`/workspace/orders/${id}`);
  redirect(`/workspace/orders/${id}`);
}

/** The buyer rates the seller once the order is completed: one review per order, in one statement. */
export async function reviewOrder(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  const rating = Number(form.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { errors: { rating: "Choose 1 to 5 stars." } };
  const body = text(form, "body", 2000);
  const res = await db.execute(sql`insert into reviews (order_id, reviewer_org_id, reviewee_org_id, reviewer_user_id, rating, body)
    select o.id, o.buyer_org_id, o.seller_org_id, ${s.user.id}, ${rating}, ${body} from orders o
    where o.id = ${id} and o.buyer_org_id = ${s.org.id} and o.status = 'completed' and not exists (select 1 from reviews r where r.order_id = o.id)
    returning reviewee_org_id`);
  if (!res.rows.length) return { error: "This order can’t be reviewed (not completed, or already reviewed)." };
  revalidatePath("/", "layout");
  redirect(`/workspace/orders/${id}?reviewed=1`);
}

// ---- Seller settings ------------------------------------------------------------------------------------------------
async function sellerAdmin(): Promise<Session> {
  const s = await requireSession();
  if (s.org.kind !== "printer" && s.org.kind !== "supplier") redirect("/workspace");
  return s;
}

export async function savePayouts(_: FormState, form: FormData): Promise<FormState> {
  const s = await sellerAdmin();
  if (!canManage(s)) return { error: "Only an owner or admin can change payout details." };
  const bankCode = text(form, "bank", 20);
  const accountNumber = text(form, "account", 30).replace(/\s+/g, "");
  if (!/^\d{6,20}$/.test(accountNumber)) return { errors: { account: "Enter the account number (digits only)." }, values: { bank: bankCode } };
  try { await savePayoutAccount(s, { bankCode, accountNumber, commissionBps: await commissionBps() }); } catch (e) {
    if (e instanceof BillingError) return { error: e.message, values: { bank: bankCode, account: accountNumber } };
    throw e;
  }
  revalidatePath("/workspace/payouts");
  redirect("/workspace/payouts?saved=1");
}

export async function saveDepositSetting(form: FormData) {
  const s = await sellerAdmin();
  const pct = Number(form.get("deposit"));
  if (canManage(s) && [10, 20, 30, 40, 50, 60, 70, 80, 90, 100].includes(pct)) await saveDeposit(s, pct * 100);
  revalidatePath("/workspace/payouts");
  redirect("/workspace/payouts?saved=1");
}

/** The seller's delivery options (zone × method, flat fee or agreed per order). Owner/admin only. */
export async function saveDeliveryOptions(_: FormState, form: FormData): Promise<FormState> {
  const s = await sellerAdmin();
  if (!canManage(s)) return { error: "Only an owner or admin can change delivery options." };
  const rows = form.getAll("deliveryOption");
  if (rows.length > 12) return { error: "Add up to 12 delivery options." };
  const options: DeliveryOption[] = [];
  const errors: Record<string, string> = {};
  rows.forEach((entry, i) => {
    let raw: Record<string, unknown> = {};
    try { raw = typeof entry === "string" && entry.length < 4096 ? JSON.parse(entry) : {}; } catch { /* reported below */ }
    const fee = String(raw.fee ?? "").trim();
    const feeMinor = fee ? priceMinor(fee) : null;
    if (fee && feeMinor === null) { errors[`option${i}`] = "Enter a valid fee, 0 for free, or leave it empty to agree it per order."; return; }
    const p = deliveryOptionSchema.safeParse({ id: String(raw.id ?? ""), zone: raw.zone, method: raw.method, area: String(raw.area ?? ""), feeMinor, terms: String(raw.terms ?? "") });
    if (!p.success) errors[`option${i}`] = p.error.issues[0]?.message ?? "Check this option.";
    else if (options.some((o) => o.id === p.data.id)) errors[`option${i}`] = "Duplicate option.";
    else options.push(p.data);
  });
  if (Object.keys(errors).length) return { errors };
  await db.insert(schema.sellerSettings).values({ orgId: s.org.id, deliveryOptions: options })
    .onConflictDoUpdate({ target: schema.sellerSettings.orgId, set: { deliveryOptions: options, updatedAt: new Date() } });
  revalidatePath("/", "layout");
  redirect("/workspace/delivery?saved=1");
}

// ---- Print on Demand orders --------------------------------------------------------------------------------------
/** A proof copy or a print run of a publication from one printer's service; the publication's files are attached. */
export async function placePublicationOrder(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const pubId = uuid.safeParse(form.get("publicationId")), serviceId = uuid.safeParse(form.get("serviceId"));
  if (!pubId.success || !serviceId.success) return { error: "Choose the printer again." };
  const pub = await publicationFor(pubId.data, s.org.id);
  if (!pub) return { error: "That item isn’t in your Print on Demand list." };
  const interior = pub.files.find((f) => f.purpose === "interior");
  if (!interior) return { error: "Upload the interior file before ordering." };
  const proof = form.get("proof") === "1";
  const qty = proof ? 1 : Number(form.get("quantity"));
  if (!Number.isInteger(qty) || qty < 1) return { error: "Enter how many copies you need." };
  const d = delivery(form);
  if (d.delivery === "deliver" && d.address.length < 5) return { errors: { address: "Enter the delivery address." } };
  let placed;
  try {
    const svc = await serviceTemplate(serviceId.data);
    if (svc !== pub.publication.template) return { error: "That printer’s service is for a different product." };
    placed = await placePrintOrder(s, serviceId.data, selectionFor(pub.spec, qty), {
      ...d, design: "upload", sample: !proof && form.get("sample") === "1", files: [], proof, publicationId: pub.publication.id,
      title: `${proof ? "Proof copy" : `${qty.toLocaleString("en")} copies`}: ${pub.publication.title}`,
      attach: pub.files.map((f) => ({ key: f.storageKey, filename: `${f.purpose}-${f.filename}`, mime: f.mimeType, size: f.sizeBytes })),
    });
  } catch (e) {
    if (e instanceof OrderError || e instanceof OrderFileError) return { error: e.message };
    throw e;
  }
  const o = await orderRow(placed.id);
  if (o) notifyOrder(o.sellerOrgId, o, "New order placed", "The buyer will pay next; you’ll be told when the payment is in. The interior and cover files are attached to the order.");
  redirect(`/workspace/orders/${placed.id}?placed=1`);
}
