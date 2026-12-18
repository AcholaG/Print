import "server-only";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Session } from "@/lib/auth";
import { selectionFor } from "@/lib/books";
import { publicationFor, serviceTemplate } from "@/lib/books-data";
import { UserError } from "@/lib/errors";
import { money } from "@/lib/format";
import { notifyOrder } from "@/lib/notify";
import { addFiles, placePrintOrder, step, type Status } from "@/lib/orders/orders";

// Order steps, files, reviews and Print on Demand orders, shared by the website's server actions and the app's API.

export async function orderRow(id: string) {
  const [o] = await db.select({ id: schema.orders.id, number: schema.orders.number, title: schema.orders.title, buyerOrgId: schema.orders.buyerOrgId, sellerOrgId: schema.orders.sellerOrgId, totalMinor: schema.orders.totalMinor, paidMinor: schema.orders.paidMinor, depositBps: schema.orders.depositBps, currency: schema.orders.currency })
    .from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  return o ?? null;
}

type StepDef = { as: "buyer" | "seller"; from: Status[]; to: Status; type: string; tell: "buyer" | "seller"; what: string; when?: ReturnType<typeof sql> };
export const STEPS: Record<string, StepDef> = {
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
export type StepName = keyof typeof STEPS;

/** Move an order one step (only from the allowed statuses, by the right side). Throws UserError if it can't. */
export async function runStep(s: Session, orderId: string, name: string, noteInput = "") {
  const def = STEPS[name];
  if (!def) throw new UserError("Unknown step.");
  const note = noteInput.trim().slice(0, 1000);
  if (def.type === "changes" && !note) throw new UserError("Say what should change.", { note: "Say what should change." });
  const o = await orderRow(orderId);
  const refund = def.type === "cancelled" && o && o.paidMinor > 0 ? ` Refund due: ${money(o.currency, o.paidMinor)}.` : "";
  const ok = await step(s, orderId, { ...def, note: (note + refund).trim() });
  if (!ok) throw new UserError(def.type === "dispatched" ? "Hand the order over once it’s fully paid." : "That step isn’t available now.", undefined, 409);
  if (o) notifyOrder(def.tell === "buyer" ? o.buyerOrgId : o.sellerOrgId, o, def.what, note || undefined);
}

/** Seller sends a design proof or sample photos (moves a print order to approval); buyer adds more artwork. */
export async function sendOrderFiles(s: Session, orderId: string, files: File[], noteInput = "") {
  const o = await orderRow(orderId);
  if (!o || (o.buyerOrgId !== s.org.id && o.sellerOrgId !== s.org.id)) throw new UserError("Not your order.", undefined, 404);
  if (!files.length) throw new UserError("Choose at least one file.", { files: "Choose at least one file." });
  const note = noteInput.trim().slice(0, 1000);
  if (o.sellerOrgId === s.org.id) {
    await addFiles(s, orderId, "proof", files, note);
    const ok = await step(s, orderId, { as: "seller", from: ["in_progress"], to: "awaiting_approval", type: "proof_sent", note, when: sql`kind = 'print'` });
    notifyOrder(o.buyerOrgId, o, ok ? "Proof ready for your approval" : "New file from the printer", note || undefined);
  } else {
    await addFiles(s, orderId, "design", files, note);
    notifyOrder(o.sellerOrgId, o, "New design file from the buyer", note || undefined);
  }
}

/** The buyer rates the seller once the order is completed: one review per order, in one statement. */
export async function reviewOrderFor(s: Session, orderId: string, rating: number, bodyInput: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new UserError("Choose 1 to 5 stars.", { rating: "Choose 1 to 5 stars." });
  const res = await db.execute(sql`insert into reviews (order_id, reviewer_org_id, reviewee_org_id, reviewer_user_id, rating, body)
    select o.id, o.buyer_org_id, o.seller_org_id, ${s.user.id}, ${rating}, ${bodyInput.trim().slice(0, 2000)} from orders o
    where o.id = ${orderId} and o.buyer_org_id = ${s.org.id} and o.status = 'completed' and not exists (select 1 from reviews r where r.order_id = o.id)
    returning reviewee_org_id`);
  if (!res.rows.length) throw new UserError("This order can’t be reviewed (not completed, or already reviewed).", undefined, 409);
}

type Delivery = { delivery: "collect" | "deliver"; optionId?: string; address: string; notes: string };

/** A proof copy or a print run of a Print on Demand item from one printer's service; the item's files are attached. */
export async function placePodOrder(s: Session, a: { publicationId: string; serviceId: string; proof: boolean; quantity: number; sample: boolean } & Delivery) {
  const pub = await publicationFor(a.publicationId, s.org.id);
  if (!pub) throw new UserError("That item isn’t in your Print on Demand list.", undefined, 404);
  if (!pub.files.some((f) => f.purpose === "interior")) throw new UserError("Upload the interior file before ordering.");
  const qty = a.proof ? 1 : a.quantity;
  if (!Number.isInteger(qty) || qty < 1) throw new UserError("Enter how many copies you need.", { quantity: "Enter how many copies you need." });
  if (a.delivery === "deliver" && a.address.trim().length < 5) throw new UserError("Enter the delivery address.", { address: "Enter the delivery address." });
  if ((await serviceTemplate(a.serviceId)) !== pub.publication.template) throw new UserError("That printer’s service is for a different product.");
  const placed = await placePrintOrder(s, a.serviceId, selectionFor(pub.spec, qty), {
    delivery: a.delivery, optionId: a.optionId, address: a.address, notes: a.notes,
    design: "upload", sample: !a.proof && a.sample, files: [], proof: a.proof, publicationId: pub.publication.id,
    title: `${a.proof ? "Proof copy" : `${qty.toLocaleString("en")} copies`}: ${pub.publication.title}`,
    attach: pub.files.map((f) => ({ key: f.storageKey, filename: `${f.purpose}-${f.filename}`, mime: f.mimeType, size: f.sizeBytes })),
  });
  const o = await orderRow(placed.id);
  if (o) notifyOrder(o.sellerOrgId, o, "New order placed", "The buyer will pay next; you’ll be told when the payment is in. The interior and cover files are attached to the order.");
  return placed;
}

/** Notify the seller of a new order (website and app). */
export async function announceOrder(orderId: string) {
  const o = await orderRow(orderId);
  if (o) notifyOrder(o.sellerOrgId, o, "New order placed", "The buyer will pay next; you’ll be told when the payment is in.");
}
