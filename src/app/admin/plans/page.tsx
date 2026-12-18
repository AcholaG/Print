import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { grantPlan, saveCommission, savePlanPrices } from "@/app/actions/billing";
import { commissionBps, DEFAULT_COMMISSION_BPS, STATUS_LABEL } from "@/lib/orders/orders";
import { PageHead } from "@/components/workspace/PageHead";
import { paystackEnabled } from "@/lib/billing/paystack";
import { formatDate, money } from "@/lib/format";
import { PAID, PLANS, planPrices, PROPOSED_PRICES } from "@/lib/plans";

export default async function AdminPlans() {
  const [prices, payments, paid] = await Promise.all([
    planPrices(),
    db.select({ p: schema.payments, org: { name: schema.organizations.name, slug: schema.organizations.slug } }).from(schema.payments).innerJoin(schema.organizations, eq(schema.organizations.id, schema.payments.orgId)).orderBy(desc(schema.payments.createdAt)).limit(50),
    db.select().from(schema.organizations).where(eq(schema.organizations.kind, "printer")).orderBy(schema.organizations.name).limit(500),
  ]);
  const [suppliers, commission, orders] = await Promise.all([
    db.select().from(schema.organizations).where(eq(schema.organizations.kind, "supplier")).orderBy(schema.organizations.name).limit(500),
    commissionBps(),
    db.select({ o: schema.orders, seller: schema.organizations.name }).from(schema.orders).innerJoin(schema.organizations, eq(schema.organizations.id, schema.orders.sellerOrgId)).orderBy(desc(schema.orders.createdAt)).limit(30),
  ]);
  return (
    <>
      <PageHead title="Plans and payments" intro={`Paystack is ${paystackEnabled() ? "switched on" : "not configured (set PAYSTACK_SECRET_KEY)"}. Payments are recorded only after Paystack’s verify API confirms them.`} />
      <form action={savePlanPrices} className="form ws-panel">
        <h2>Monthly prices (KES)</h2>
        <p className="muted small">Proposed from the business plan: {Object.entries(PROPOSED_PRICES).map(([k, v]) => `${PLANS[k as keyof typeof PLANS].name} ${v.toLocaleString("en")}`).join(" · ")}. Changes apply to new payments.</p>
        <div className="form-row">{PAID.map((id) => <label className="field" key={id}><span>{PLANS[id].name}</span><input name={id} type="number" min={1} step={1} defaultValue={prices[id as keyof typeof prices]} required /></label>)}</div>
        <button className="primary fit">Save prices</button>
      </form>
      <form action={saveCommission} className="form ws-panel">
        <h2>Commission on orders</h2>
        <p className="muted small">Printopia’s share of each order paid online, deducted by Paystack from the seller’s settlement. Fixed on each order when it’s placed; changes apply to new orders. Default {DEFAULT_COMMISSION_BPS / 100}%.</p>
        <label className="field"><span>Commission (%)</span><input name="commission" type="number" min={0} max={30} step={0.01} defaultValue={commission / 100} required /></label>
        <button className="primary fit">Save commission</button>
      </form>
      <section className="ws-panel"><h2>Recent orders</h2>
        {orders.length ? <ul className="ws-list">{orders.map(({ o, seller }) => <li key={o.id}><span><Link href={`/workspace/orders/${o.id}`}>#{o.number} {o.title}</Link> · {seller}</span><span className="muted">{STATUS_LABEL[o.status]} · {money(o.currency, o.paidMinor)} of {money(o.currency, o.totalMinor)} paid · {o.commissionBps / 100}% · {formatDate(o.createdAt)}</span></li>)}</ul> : <p className="muted">No orders yet.</p>}
      </section>
      <form action={grantPlan} className="form ws-panel">
        <h2>Set a plan without payment</h2>
        <p className="muted small">For launch partners or corrections. Choose Free to remove a plan.</p>
        <div className="form-row">
          <label className="field"><span>Organization</span><select name="orgId" required>{[...paid, ...suppliers].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          <label className="field"><span>Plan</span><select name="plan">{(["free", ...PAID] as const).map((id) => <option key={id} value={id}>{PLANS[id].name}</option>)}</select></label>
        </div>
        <label className="field"><span>Until</span><input name="until" type="date" /></label>
        <button className="secondary fit">Set plan</button>
      </form>
      <section className="ws-panel"><h2>Recent payments</h2>
        {payments.length ? <ul className="ws-list">{payments.map(({ p, org }) => <li key={p.id}><span><Link href={`/companies/${org.slug}`}>{org.name}</Link> · {PLANS[p.plan as keyof typeof PLANS]?.name ?? p.plan} × {p.months} · {money(p.currency, p.amountMinor)}</span><span className="muted">{p.status} · {formatDate(p.createdAt)} · {p.reference}</span></li>)}</ul> : <p className="muted">No payments yet.</p>}
      </section>
    </>
  );
}
