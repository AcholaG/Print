import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { PlanForm } from "@/components/forms/PlanForm";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { MONTH_OPTIONS, paystackEnabled } from "@/lib/billing/paystack";
import { formatDate, money } from "@/lib/format";
import { currentPlan, PAID, PLANS, planPrices } from "@/lib/plans";

const PAYMENT_NOTE: Record<string, string> = {
  success: "Payment confirmed. Your plan is active.", pending: "We’re waiting for Paystack to confirm the payment. This page updates once it does (within the hour at most).",
  failed: "The payment didn’t go through. Nothing was charged.", abandoned: "The payment wasn’t completed.", mismatch: "Paystack reported a different amount. We’ll look into it; contact us if you were charged.",
};

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const s = await requireSession();
  const sp = await searchParams;
  const now = currentPlan(s.org);
  const [prices, payments] = await Promise.all([planPrices(), db.select().from(schema.payments).where(eq(schema.payments.orgId, s.org.id)).orderBy(desc(schema.payments.createdAt)).limit(10)]);
  const offered = PAID.filter((id) => PLANS[id].for.includes(s.org.kind));
  const cols = [PLANS.free, ...offered.map((id) => PLANS[id])];
  return (
    <>
      <PageHead title="Plan" intro="Every account can post, quote and bid for free. Paid plans add extras: a place in the Featured strip on Discover, more photos per post, more team members and profile statistics." />
      {sp.payment && PAYMENT_NOTE[sp.payment] ? <Notice tone={sp.payment === "success" ? "ok" : "warn"}>{PAYMENT_NOTE[sp.payment]}</Notice> : null}
      <section className="ws-panel">
        <h2>Current plan: {now.name}</h2>
        <p>{now.id === "free" ? "Free, with no time limit." : `Paid until ${formatDate(s.org.planUntil!)}. It returns to Free after that unless you pay again.`}</p>
      </section>
      <div className="table-scroll"><table className="ws-table">
        <thead><tr><th scope="col">Plan</th>{cols.map((p) => <th scope="col" key={p.id}>{p.name}</th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">Price per month (proposed)</th>{cols.map((p) => <td key={p.id}>{p.id === "free" ? "KES 0" : `KES ${prices[p.id as keyof typeof prices].toLocaleString("en")}`}</td>)}</tr>
          <tr><th scope="row">Posting, quoting and bidding</th>{cols.map((p) => <td key={p.id}>Unlimited</td>)}</tr>
          <tr><th scope="row">Photos per post</th>{cols.map((p) => <td key={p.id}>{p.photosPerPost}</td>)}</tr>
          <tr><th scope="row">Team members</th>{cols.map((p) => <td key={p.id}>{p.teamSeats}</td>)}</tr>
          <tr><th scope="row">Featured strip on Discover</th>{cols.map((p) => <td key={p.id}>{p.featured ? "Yes" : "—"}</td>)}</tr>
          <tr><th scope="row">Profile statistics</th>{cols.map((p) => <td key={p.id}>{p.stats ? "Yes" : "—"}</td>)}</tr>
        </tbody>
      </table></div>
      <p className="muted small">Prices are proposed and may change before launch. Featured placement is labelled as paid and never changes the rankings, which come only from jobs completed and ratings.</p>
      {!offered.length ? null : s.role === "member" ? <p className="muted">Ask an owner or admin to change the plan.</p>
        : paystackEnabled() ? <PlanForm plans={offered.map((id) => ({ id, name: PLANS[id].name, price: prices[id as keyof typeof prices] }))} months={MONTH_OPTIONS} />
        : <p className="muted">Online payment isn’t switched on yet.</p>}
      {payments.length ? (
        <section className="ws-panel"><h2>Payments</h2>
          <ul className="ws-list">{payments.map((p) => <li key={p.id}><span>{formatDate(p.createdAt)} · {PLANS[p.plan as keyof typeof PLANS]?.name ?? p.plan} × {p.months} · {money(p.currency, p.amountMinor)}</span><span className="muted">{p.status === "success" ? "Paid" : p.status}</span></li>)}</ul>
        </section>
      ) : null}
    </>
  );
}
