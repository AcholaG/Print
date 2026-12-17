import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gt, inArray, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Session } from "@/lib/auth";
import { appUrl } from "@/lib/email";
import { PAID, PLANS, planPrices, type PlanId } from "@/lib/plans";

/**
 * Plan payments through Paystack (Printopia's own Paystack business; secret in PAYSTACK_SECRET_KEY).
 *
 * A payment is recorded only after Paystack's verify API confirms it (reference, amount and currency must match
 * what we asked for). Verification runs from the return URL, the signed webhook, and the hourly cron for pending
 * attempts; it is idempotent: one atomic claim per reference extends the plan exactly once.
 */
export const REFERENCE_PREFIX = "PRP-";
export const MONTH_OPTIONS = [1, 3, 6, 12] as const;
export const paystackEnabled = () => !!process.env.PAYSTACK_SECRET_KEY?.trim();
const API = () => (process.env.PAYSTACK_API_BASE || "https://api.paystack.co").replace(/\/+$/, "");

export class BillingError extends Error {}

export async function paystack<T>(path: string, init?: { method?: string; body?: unknown }) {
  const res = await fetch(`${API()}${path}`, {
    method: init?.method ?? "GET",
    headers: { authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY?.trim()}`, "content-type": "application/json" },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json().catch(() => null)) as { status: boolean; message: string; data: T } | null;
  if (!json) throw new BillingError(`Paystack returned ${res.status}.`);
  return json;
}

/** Start a payment for a plan; returns the Paystack checkout URL. Amounts are KES cents. */
export async function startPlanPayment(s: Session, plan: PlanId, months: number) {
  if (!paystackEnabled()) throw new BillingError("Online payment isn't available yet.");
  if (!PAID.includes(plan) || !PLANS[plan].for.includes(s.org.kind)) throw new BillingError("That plan isn't available for your account type.");
  if (!(MONTH_OPTIONS as readonly number[]).includes(months)) throw new BillingError("Choose 1, 3, 6 or 12 months.");
  const prices = await planPrices();
  const amountMinor = prices[plan as Exclude<PlanId, "free">] * months * 100;
  const reference = `${REFERENCE_PREFIX}${randomBytes(9).toString("hex")}`;
  await db.insert(schema.payments).values({ orgId: s.org.id, userId: s.user.id, plan, months, reference, amountMinor, currency: "KES", email: s.user.email });
  const r = await paystack<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: {
      email: s.user.email, amount: amountMinor, currency: "KES", reference,
      callback_url: appUrl("/api/billing/callback"),
      metadata: { org_id: s.org.id, plan, months, cancel_action: appUrl("/workspace/plan"),
        custom_fields: [{ display_name: "Plan", variable_name: "plan", value: `${PLANS[plan].name} × ${months} month${months > 1 ? "s" : ""}` }, { display_name: "Account", variable_name: "account", value: s.org.name }] },
    },
  });
  if (!r.status || !r.data?.authorization_url) {
    console.error("paystack: initialize failed", r.message);
    await db.update(schema.payments).set({ status: "failed", checkedAt: new Date() }).where(eq(schema.payments.reference, reference));
    throw new BillingError("We couldn't start the payment. Please try again.");
  }
  return r.data.authorization_url;
}

type VerifyData = { id: number; status: string; reference: string; amount: number; currency: string; channel: string | null; paid_at: string | null; metadata?: { org_id?: string } | string | null };

/** Ask Paystack about one of our references and, if it succeeded and matches, extend the plan. Safe to repeat. */
export async function verifyPlanPayment(reference: string): Promise<{ status: string; recorded: boolean }> {
  const [attempt] = await db.select().from(schema.payments).where(eq(schema.payments.reference, reference)).limit(1);
  if (!attempt) return { status: "unknown", recorded: false };
  if (attempt.status === "success") return { status: "success", recorded: false };
  const r = await paystack<VerifyData>(`/transaction/verify/${encodeURIComponent(reference)}`);
  const d = r.data;
  if (!r.status || !d) {
    await db.update(schema.payments).set({ checkedAt: new Date() }).where(eq(schema.payments.id, attempt.id));
    return { status: attempt.status, recorded: false };
  }
  const meta = typeof d.metadata === "object" && d.metadata ? d.metadata : {};
  const matches = d.reference === reference && d.amount === attempt.amountMinor && d.currency === attempt.currency && (!meta.org_id || meta.org_id === attempt.orgId);
  if (d.status !== "success" || !matches) {
    if (d.status === "success") console.error("paystack: verified transaction doesn't match the attempt", { reference, amount: d.amount, currency: d.currency });
    const status = d.status === "success" ? "mismatch" : d.status === "failed" || d.status === "abandoned" ? d.status : "pending";
    await db.update(schema.payments).set({ status: status as "pending", channel: d.channel, providerId: String(d.id), checkedAt: new Date() })
      .where(and(eq(schema.payments.id, attempt.id), sql`${schema.payments.status} <> 'success'`));
    return { status, recorded: false };
  }
  const paidAt = d.paid_at ? new Date(d.paid_at) : new Date();
  // The claim and the plan extension in one statement. Same plan: extends from the current end date if it's still
  // running; a different plan starts today.
  const res = await db.execute(sql`
    with claimed as (
      update payments set status = 'success', paid_at = ${paidAt.toISOString()}::timestamptz, channel = ${d.channel}, provider_id = ${String(d.id)}, checked_at = now()
      where id = ${attempt.id} and status <> 'success'
      returning org_id, plan, months
    )
    update organizations o set
      plan = c.plan,
      plan_until = (case when o.plan = c.plan and o.plan_until >= (now() at time zone 'Africa/Nairobi')::date then o.plan_until
                         else (now() at time zone 'Africa/Nairobi')::date end + make_interval(months => c.months))::date,
      updated_at = now()
    from claimed c where o.id = c.org_id
    returning o.id`);
  return { status: "success", recorded: res.rows.length > 0 };
}

/** Cron: re-check recent attempts still pending (the payer closed the window before returning). */
export async function checkPendingPayments(limit = 20) {
  if (!paystackEnabled()) return { checked: 0, recorded: 0 };
  const rows = await db.select({ reference: schema.payments.reference }).from(schema.payments)
    .where(and(inArray(schema.payments.status, ["pending", "abandoned"]), gt(schema.payments.createdAt, sql`now() - interval '48 hours'`), lt(schema.payments.createdAt, sql`now() - interval '2 minutes'`)))
    .orderBy(schema.payments.createdAt).limit(limit);
  let recorded = 0;
  for (const r of rows) {
    try { if ((await verifyPlanPayment(r.reference)).recorded) recorded++; } catch (e) { console.error("paystack: re-check failed", r.reference, e); }
  }
  return { checked: rows.length, recorded };
}
