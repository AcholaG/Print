"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireSession, type Session } from "@/lib/auth";
import { BillingError } from "@/lib/billing/paystack";
import { selectionSchema } from "@/lib/catalog/pricing";
import { priceMinor, type FormState } from "@/lib/forms";
import { deliveryOptionSchema, type DeliveryOption } from "@/lib/orders/delivery";
import { gateWrite } from "@/lib/gate";
import { filesFrom } from "@/lib/media";
import { notifyOrder } from "@/lib/notify";
import { OrderFileError } from "@/lib/orders/files";
import { commissionBps, OrderError, placePrintOrder, placeSupplyOrder } from "@/lib/orders/orders";
import { recordOfflinePayment, saveDeposit, savePayoutAccount, startOrderPayment } from "@/lib/orders/payments";
import { canManage } from "@/lib/team";
import { UserError } from "@/lib/errors";
import { announceOrder, orderRow, placePodOrder, reviewOrderFor, runStep, sendOrderFiles } from "@/lib/orders/flow";

const uuid = z.string().uuid();
const text = (form: FormData, name: string, max = 2000) => String(form.get(name) ?? "").trim().slice(0, max);
function delivery(form: FormData) {
  // "collect", "deliver" (seller has no options: cost agreed) or "opt:<id>" (one of the seller's delivery options).
  const raw = String(form.get("delivery") ?? "collect");
  const d = raw === "collect" ? "collect" as const : "deliver" as const;
  return { delivery: d, optionId: raw.startsWith("opt:") ? raw.slice(4) : undefined, address: d === "deliver" ? text(form, "address", 500) : "", notes: text(form, "notes") };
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
  await announceOrder(placed.id);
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
  await announceOrder(placed.id);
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

// ---- Steps, files, reviews (lib/orders/flow.ts) -------------------------------------------------------------------
export async function orderStep(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  const blocked = gateWrite(s);
  if (blocked) redirect(`/workspace/orders/${id}?error=${encodeURIComponent(blocked)}`);
  let problem = "";
  try { await runStep(s, id, String(form.get("step")), text(form, "note", 1000)); } catch (e) { if (e instanceof UserError) problem = e.message; else throw e; }
  if (problem) redirect(`/workspace/orders/${id}?error=${encodeURIComponent(problem)}`);
  revalidatePath(`/workspace/orders/${id}`);
  redirect(`/workspace/orders/${id}`);
}

/** Seller sends a design proof or sample photos for approval; buyer adds more artwork. */
export async function orderFiles(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  try { await sendOrderFiles(s, id, filesFrom(form, "files"), text(form, "note", 1000)); } catch (e) {
    if (e instanceof OrderFileError || e instanceof UserError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/workspace/orders/${id}`);
  redirect(`/workspace/orders/${id}`);
}

/** The buyer rates the seller once the order is completed. */
export async function reviewOrder(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const id = uuid.parse(form.get("orderId"));
  try { await reviewOrderFor(s, id, Number(form.get("rating")), text(form, "body", 2000)); } catch (e) {
    if (e instanceof UserError) return e.fields ? { errors: e.fields } : { error: e.message };
    throw e;
  }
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
/** A proof copy or a print run of a Print on Demand item from one printer's service. */
export async function placePublicationOrder(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked };
  const pubId = uuid.safeParse(form.get("publicationId")), serviceId = uuid.safeParse(form.get("serviceId"));
  if (!pubId.success || !serviceId.success) return { error: "Choose the printer again." };
  let placed;
  try {
    placed = await placePodOrder(s, { ...delivery(form), publicationId: pubId.data, serviceId: serviceId.data, proof: form.get("proof") === "1", quantity: Number(form.get("quantity")), sample: form.get("sample") === "1" });
  } catch (e) {
    if (e instanceof UserError) return e.fields ? { errors: e.fields } : { error: e.message };
    if (e instanceof OrderError || e instanceof OrderFileError) return { error: e.message };
    throw e;
  }
  redirect(`/workspace/orders/${placed.id}?placed=1`);
}
