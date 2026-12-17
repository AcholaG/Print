import { saveDepositSetting } from "@/app/actions/orders";
import { PayoutForm } from "@/components/forms/OrderForms";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { paystackEnabled } from "@/lib/billing/paystack";
import { banks } from "@/lib/orders/payments";
import { commissionBps, sellerSettings } from "@/lib/orders/orders";
import { canManage } from "@/lib/team";

/** How a printer or supplier gets paid for orders, and how much it asks up front. */
export default async function PayoutsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const s = await requireSession();
  if (s.org.kind !== "printer" && s.org.kind !== "supplier") return <><PageHead title="Payouts" /><p className="muted">Payouts are for printing businesses and suppliers.</p></>;
  const online = paystackEnabled();
  const [settings, commission, list, sp] = await Promise.all([sellerSettings(s.org.id), commissionBps(), online ? banks().catch(() => []) : Promise.resolve([]), searchParams]);
  const deposit = (settings?.depositBps ?? 10000) / 100;
  return (
    <>
      <PageHead title="Payouts" intro={`Clients pay on Printopia through Paystack. Each payment goes straight to your account; Printopia’s commission (${commission / 100}% of each order, not charged on delivery fees) and Paystack’s fee are deducted automatically.`} />
      {sp.saved ? <Notice>Saved.</Notice> : null}
      <section className="ws-panel">
        <h2>Payout account</h2>
        {settings?.subaccountCode ? <p>{settings.bankName} · account ending {settings.accountLast4}{settings.accountName ? ` · ${settings.accountName}` : ""}</p> : <p className="muted">Not set up yet. Clients can’t pay online until it is.</p>}
      </section>
      {!online ? <p className="muted">Online payment isn’t switched on yet. Until it is, clients pay you directly and you record each payment on the order.</p>
        : canManage(s) ? <PayoutForm banks={list} current={settings?.bankCode ?? null} /> : <p className="muted">Ask an owner or admin to set up payouts.</p>}
      <form action={saveDepositSetting} className="form ws-panel">
        <h2>Payment when ordering</h2>
        <p className="muted small">Ask for full payment up front, or a deposit with the balance due before collection or dispatch. Applies to new orders.</p>
        <label className="field"><span>Clients pay when ordering</span>
          <select name="deposit" defaultValue={String(deposit)} disabled={!canManage(s)}>{[100, 90, 80, 70, 60, 50, 40, 30, 20, 10].map((p) => <option key={p} value={p}>{p === 100 ? "100% (full payment)" : `${p}% deposit`}</option>)}</select>
        </label>
        {canManage(s) ? <button className="primary fit">Save</button> : null}
      </form>
    </>
  );
}
