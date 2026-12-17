import "server-only";
import { goodsShare } from "./delivery";
import { randomBytes } from "node:crypto";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Session } from "@/lib/auth";
import { BillingError, paystack, paystackEnabled } from "@/lib/billing/paystack";
import { appUrl } from "@/lib/email";
import { money } from "@/lib/format";
import { notifyOrder } from "@/lib/notify";
import { amountDue, sellerSettings } from "./orders";

/*
 * Order payments through Paystack split payments: each charge goes to the seller's own Paystack subaccount, and
 * Printopia's commission (orders.commission_bps, fixed when the order was placed) is taken as the transaction charge.
 * Paystack's fees are borne by the subaccount. Printopia never holds the seller's money.
 *
 * As with plans, a payment is recorded only after Paystack's verify API confirms reference, amount and currency, and
 * one atomic claim per reference adds it to the order exactly once (return URL, webhook and cron may all try).
 * While online payment isn't switched on, the seller can record a payment made to them directly (M-Pesa, bank).
 */
export const ORDER_REFERENCE_PREFIX = "PRO-";

export const commissionOf = (amountMinor: number, bps: number) => Math.round((amountMinor * bps) / 10000);

/** Start paying what's due on an order (buyer). Returns the Paystack checkout URL. */
export async function startOrderPayment(s: Session, orderId: string) {
  if (!paystackEnabled()) throw new BillingError("Online payment isn't switched on yet. Pay the seller directly and they will record it.");
  const [o] = await db.select().from(schema.orders).where(and(eq(schema.orders.id, orderId), eq(schema.orders.buyerOrgId, s.org.id))).limit(1);
  if (!o || o.status === "cancelled" || o.status === "completed") throw new BillingError("This order can’t be paid.");
  const due = amountDue(o);
  if (!due.amount) throw new BillingError("Nothing is due on this order.");
  const seller = await sellerSettings(o.sellerOrgId);
  if (!seller?.subaccountCode) throw new BillingError("This seller hasn’t set up how they get paid yet. We’ve let them know; please try again later.");
  const reference = `${ORDER_REFERENCE_PREFIX}${randomBytes(9).toString("hex")}`;
  const commission = commissionOf(goodsShare(due.amount, o.totalMinor, o.deliveryFeeMinor), o.commissionBps); // none on delivery
  await db.insert(schema.orderPayments).values({ orderId: o.id, purpose: due.purpose, method: "paystack", reference, amountMinor: due.amount, commissionMinor: commission, currency: o.currency, email: s.user.email });
  const r = await paystack<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: s.user.email, amount: due.amount, currency: o.currency, reference,
      subaccount: seller.subaccountCode, transaction_charge: commission, bearer: "subaccount",
      callback_url: appUrl("/api/orders/callback"),
      metadata: { order_id: o.id, purpose: due.purpose, cancel_action: appUrl(`/workspace/orders/${o.id}`),
        custom_fields: [{ display_name: "Order", variable_name: "order", value: `#${o.number} ${o.title}` }] },
    },
  });
  if (!r.status || !r.data?.authorization_url) {
    console.error("paystack: order initialize failed", r.message);
    await db.update(schema.orderPayments).set({ status: "failed", checkedAt: new Date() }).where(eq(schema.orderPayments.reference, reference));
    throw new BillingError("We couldn't start the payment. Please try again.");
  }
  return r.data.authorization_url;
}

/**
 * Record a successful payment once: mark it paid, add it to the order (never above the total), move a new order into
 * progress, and on a supply order's first payment take the quantity out of stock. One statement.
 */
async function claim(reference: string, extra: { providerId?: string | null; channel?: string | null }, note: string) {
  const res = await db.execute(sql`with c as (
      update order_payments set status = 'success', paid_at = now(), checked_at = now(), provider_id = ${extra.providerId ?? null}, channel = ${extra.channel ?? null}
      where reference = ${reference} and status <> 'success' returning order_id, amount_minor),
    before as (select o.id, o.status, o.kind, o.product_id, o.quantity from orders o join c on c.order_id = o.id),
    u as (update orders o set paid_minor = least(o.total_minor, o.paid_minor + c.amount_minor), updated_at = now(),
        status = case when o.status = 'awaiting_payment' then 'in_progress'::order_status else o.status end
      from c where o.id = c.order_id returning o.id),
    st as (update products p set stock = greatest(p.stock - b.quantity, 0) from before b
      where b.kind = 'supply' and b.status = 'awaiting_payment' and p.id = b.product_id and p.stock is not null returning p.id),
    ev as (insert into order_events (order_id, type, note) select order_id, 'paid', ${note} from c returning order_id)
    select order_id from c`);
  return (res.rows[0] as { order_id: string } | undefined)?.order_id ?? null;
}

type VerifyData = { id: number; status: string; reference: string; amount: number; currency: string; channel: string | null; metadata?: { order_id?: string } | string | null };

/** Ask Paystack about one of our order references and record it if it succeeded and matches. Safe to repeat. */
export async function verifyOrderPayment(reference: string): Promise<{ status: string; orderId: string | null; recorded: boolean }> {
  const [attempt] = await db.select().from(schema.orderPayments).where(eq(schema.orderPayments.reference, reference)).limit(1);
  if (!attempt) return { status: "unknown", orderId: null, recorded: false };
  if (attempt.status === "success") return { status: "success", orderId: attempt.orderId, recorded: false };
  const r = await paystack<VerifyData>(`/transaction/verify/${encodeURIComponent(reference)}`);
  const d = r.data;
  if (!r.status || !d) {
    await db.update(schema.orderPayments).set({ checkedAt: new Date() }).where(eq(schema.orderPayments.id, attempt.id));
    return { status: attempt.status, orderId: attempt.orderId, recorded: false };
  }
  const meta = typeof d.metadata === "object" && d.metadata ? d.metadata : {};
  const matches = d.reference === reference && d.amount === attempt.amountMinor && d.currency === attempt.currency && (!meta.order_id || meta.order_id === attempt.orderId);
  if (d.status !== "success" || !matches) {
    if (d.status === "success") console.error("paystack: verified order payment doesn't match", { reference, amount: d.amount, currency: d.currency });
    const status = d.status === "success" ? "mismatch" : d.status === "failed" || d.status === "abandoned" ? d.status : "pending";
    await db.update(schema.orderPayments).set({ status: status as "pending", channel: d.channel, providerId: String(d.id), checkedAt: new Date() })
      .where(and(eq(schema.orderPayments.id, attempt.id), sql`${schema.orderPayments.status} <> 'success'`));
    return { status, orderId: attempt.orderId, recorded: false };
  }
  const label = attempt.purpose === "deposit" ? "Deposit" : attempt.purpose === "balance" ? "Balance" : "Payment";
  const recorded = await claim(reference, { providerId: String(d.id), channel: d.channel }, `${label} of ${money(attempt.currency, attempt.amountMinor)} paid online.`);
  if (recorded) {
    const [o] = await db.select({ id: schema.orders.id, number: schema.orders.number, title: schema.orders.title, sellerOrgId: schema.orders.sellerOrgId }).from(schema.orders).where(eq(schema.orders.id, recorded)).limit(1);
    if (o) notifyOrder(o.sellerOrgId, o, `${label} received`, `The buyer paid ${money(attempt.currency, attempt.amountMinor)} online.`);
  }
  return { status: "success", orderId: attempt.orderId, recorded: !!recorded };
}

/** Recheck recent unfinished order payments (cron), in case the return URL and webhook both missed. */
export async function checkPendingOrderPayments(limit = 20) {
  if (!paystackEnabled()) return { checked: 0, recorded: 0 };
  const rows = await db.select({ reference: schema.orderPayments.reference }).from(schema.orderPayments)
    .where(and(eq(schema.orderPayments.method, "paystack"), inArray(schema.orderPayments.status, ["pending", "abandoned"]),
      gt(schema.orderPayments.createdAt, sql`now() - interval '48 hours'`), lt(schema.orderPayments.createdAt, sql`now() - interval '2 minutes'`)))
    .limit(limit);
  let recorded = 0;
  for (const r of rows) {
    try { if ((await verifyOrderPayment(r.reference)).recorded) recorded++; } catch (e) { console.error("order payment recheck failed", r.reference, e); }
  }
  return { checked: rows.length, recorded };
}

/** While online payment is off: the seller records that the buyer paid what was due directly to them. */
export async function recordOfflinePayment(s: Session, orderId: string) {
  if (paystackEnabled()) throw new BillingError("Online payment is switched on: the buyer pays on Printopia.");
  const [o] = await db.select().from(schema.orders).where(and(eq(schema.orders.id, orderId), eq(schema.orders.sellerOrgId, s.org.id))).limit(1);
  if (!o || o.status === "cancelled") throw new BillingError("This order can’t take a payment.");
  const due = amountDue(o);
  if (!due.amount) throw new BillingError("Nothing is due on this order.");
  const reference = `OFF-${randomBytes(9).toString("hex")}`;
  await db.insert(schema.orderPayments).values({ orderId: o.id, purpose: due.purpose, method: "offline", reference, amountMinor: due.amount, commissionMinor: 0, currency: o.currency });
  const label = due.purpose === "deposit" ? "Deposit" : due.purpose === "balance" ? "Balance" : "Payment";
  await claim(reference, {}, `${label} of ${money(o.currency, due.amount)} received directly (recorded by ${s.org.name}).`);
}

// ---- Seller payout account (Paystack subaccount) --------------------------------------------------------------------
export type Bank = { name: string; code: string };

export async function banks(): Promise<Bank[]> {
  if (!paystackEnabled()) return [];
  const r = await paystack<{ name: string; code: string; active: boolean }[]>("/bank?country=kenya&perPage=200");
  return (r.status && Array.isArray(r.data) ? r.data : []).filter((b) => b.active !== false).map((b) => ({ name: b.name, code: b.code }));
}

/** Create or update the seller's subaccount; Paystack checks the account number with the bank. */
export async function savePayoutAccount(s: Session, input: { bankCode: string; accountNumber: string; commissionBps: number }) {
  if (!paystackEnabled()) throw new BillingError("Online payment isn't switched on yet.");
  const list = await banks();
  const bank = list.find((b) => b.code === input.bankCode);
  if (!bank) throw new BillingError("Choose your bank.");
  const existing = await sellerSettings(s.org.id);
  const body = { business_name: s.org.name, settlement_bank: bank.code, account_number: input.accountNumber, percentage_charge: input.commissionBps / 100 };
  const r = existing?.subaccountCode
    ? await paystack<{ subaccount_code: string; account_name?: string }>(`/subaccount/${encodeURIComponent(existing.subaccountCode)}`, { method: "PUT", body })
    : await paystack<{ subaccount_code: string; account_name?: string }>("/subaccount", { method: "POST", body });
  if (!r.status || !r.data?.subaccount_code) throw new BillingError(r.message || "Paystack couldn’t verify that account. Check the bank and account number.");
  const values = { subaccountCode: r.data.subaccount_code, bankCode: bank.code, bankName: bank.name, accountLast4: input.accountNumber.slice(-4), accountName: r.data.account_name ?? null, updatedAt: new Date() };
  await db.insert(schema.sellerSettings).values({ orgId: s.org.id, ...values }).onConflictDoUpdate({ target: schema.sellerSettings.orgId, set: values });
}

export async function saveDeposit(s: Session, depositBps: number) {
  await db.insert(schema.sellerSettings).values({ orgId: s.org.id, depositBps }).onConflictDoUpdate({ target: schema.sellerSettings.orgId, set: { depositBps, updatedAt: new Date() } });
}
