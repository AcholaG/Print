import Link from "next/link";
import { notFound } from "next/navigation";
import { markPaidOffline, orderStep, payOrder } from "@/app/actions/orders";
import { OrderFilesForm, OrderReviewForm } from "@/components/forms/OrderForms";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { paystackEnabled } from "@/lib/billing/paystack";
import { formatDate, money } from "@/lib/format";
import { amountDue, orderFor, sellerSettings, STATUS_LABEL } from "@/lib/orders/orders";
import { deliveryLabel, parseDeliveryOptions } from "@/lib/orders/delivery";

const EVENT_LABEL: Record<string, string> = {
  placed: "Order placed", paid: "Payment", files_design: "Design files added", files_proof: "Files from the seller", proof_sent: "Sent for approval",
  approved: "Approved for production", changes: "Changes requested", production: "Production started", ready: "Ready", dispatched: "Dispatched or collected",
  completed: "Received", cancelled: "Cancelled",
};
const size = (b: number) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

function Step({ orderId, step, label, primary, note }: { orderId: string; step: string; label: string; primary?: boolean; note?: string }) {
  return (
    <form action={orderStep} className="order-step">
      <input type="hidden" name="orderId" value={orderId} /><input type="hidden" name="step" value={step} />
      {note ? <textarea name="note" rows={2} maxLength={1000} placeholder={note} required={step === "changes"} /> : null}
      <button className={primary ? "primary" : "secondary"}>{label}</button>
    </form>
  );
}

/** One order, for the buyer and the seller: what was ordered, money, files, the next step and the timeline. */
export default async function OrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ placed?: string; payment?: string; error?: string; reviewed?: string }> }) {
  const s = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await orderFor(id, s);
  if (!data) notFound();
  const { order: o, role, buyer, seller, events, files, payments, review } = data;
  const ship = o.deliveryOption ? parseDeliveryOptions([o.deliveryOption])[0] ?? null : null;
  const due = amountDue(o);
  const online = paystackEnabled();
  const sellerReady = online ? !!(await sellerSettings(o.sellerOrgId))?.subaccountCode : false;
  const spec = o.spec as { summary?: string[]; lines?: { label: string; pieces: number; unitMinor: number; totalMinor: number }[]; discountMinor?: number; discountBps?: number; unitPriceMinor?: number; unitLabel?: string };
  const isBuyer = role === "buyer", isSeller = role === "seller";
  const print = o.kind === "print";
  const needsApproval = print && (o.designMode === "request" || o.sampleRequested);
  const waitingFor = o.status === "awaiting_payment" ? "buyer" : o.status === "awaiting_approval" ? "buyer" : o.status === "dispatched" ? "buyer" : ["in_progress", "in_production", "ready"].includes(o.status) ? "seller" : null;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/orders">Orders</Link> / #{o.number}</p>
      {sp.placed ? <Notice>Order placed. {due.amount ? `Next: pay ${money(o.currency, due.amount)} so ${seller.name} can start.` : ""}</Notice> : null}
      {sp.payment === "success" ? <Notice>Payment confirmed.</Notice> : sp.payment ? <Notice tone="warn">{sp.payment === "pending" ? "We’re waiting for Paystack to confirm the payment; this page updates once it does." : "The payment didn’t go through. Nothing was charged."}</Notice> : null}
      {sp.error ? <Notice tone="warn">{sp.error}</Notice> : null}
      {sp.reviewed ? <Notice>Thank you. Your review is on their profile.</Notice> : null}
      <PageHead title={`#${o.number} · ${o.title}`} intro={`${STATUS_LABEL[o.status]} · ${isBuyer ? `from ${seller.name}` : `for ${buyer.name}`} · placed ${formatDate(o.createdAt)}`} />

      <div className="order-cols">
        <section className="ws-panel">
          <h2>What was ordered</h2>
          <ul className="plain-list">{(spec.summary ?? []).map((l) => <li key={l}>{l}</li>)}</ul>
          {print && o.designMode !== "none" ? <p className="small">Design: {o.designMode === "request" ? "the printer designs it" : "the buyer’s files"}{o.sampleRequested ? " · sample before production" : ""}</p> : null}
          <p className="small">{o.delivery === "deliver" ? <>{ship ? <>{deliveryLabel(ship)}{ship.terms ? ` (${ship.terms})` : ""}<br /></> : null}Deliver to: {o.deliveryAddress}{ship && ship.feeMinor == null ? <><br /><span className="muted">Delivery fee agreed with the seller and paid outside Printopia.</span></> : null}</> : "Collection from the seller"}</p>
          {o.notes ? <p className="pre small">Notes: {o.notes}</p> : null}
          <p className="small"><Link href={`/companies/${isBuyer ? seller.slug : buyer.slug}`}>{isBuyer ? seller.name : buyer.name}</Link> · <Link href={`/messages?to=${isBuyer ? o.sellerOrgId : o.buyerOrgId}`}>Message</Link></p>
        </section>
        <section className="ws-panel order-money">
          <h2>Payment</h2>
          {(spec.lines ?? []).map((l) => <p key={l.label}><span>{l.label === "Each" ? `${l.pieces.toLocaleString("en")} × ${money(o.currency, l.unitMinor)}` : `${l.label}: ${l.pieces} × ${money(o.currency, l.unitMinor)}`}</span><b>{money(o.currency, l.totalMinor)}</b></p>)}
          {spec.unitPriceMinor ? <p><span>{o.quantity.toLocaleString("en")} × {money(o.currency, spec.unitPriceMinor)}</span><b>{money(o.currency, o.subtotalMinor)}</b></p> : null}
          {spec.discountMinor ? <p><span>Quantity discount ({(spec.discountBps ?? 0) / 100}%)</span><b>−{money(o.currency, spec.discountMinor)}</b></p> : null}
          {o.designFeeMinor ? <p><span>Design</span><b>{money(o.currency, o.designFeeMinor)}</b></p> : null}
          {o.sampleRequested ? <p><span>Sample</span><b>{o.sampleFeeMinor ? money(o.currency, o.sampleFeeMinor) : "Free"}</b></p> : null}
          {ship && ship.feeMinor != null ? <p><span>Delivery</span><b>{o.deliveryFeeMinor ? money(o.currency, o.deliveryFeeMinor) : "Free"}</b></p> : null}
          <p className="order-total"><span>Total</span><b>{money(o.currency, o.totalMinor)}</b></p>
          <p><span>Paid</span><b>{money(o.currency, o.paidMinor)}</b></p>
          {due.amount && o.status !== "cancelled" ? <p><span>{due.purpose === "deposit" ? `Deposit due (${o.depositBps / 100}%)` : due.purpose === "balance" ? "Balance due" : "Due"}</span><b>{money(o.currency, due.amount)}</b></p> : null}
          {isBuyer && due.amount && !["cancelled", "completed"].includes(o.status) ? (
            online
              ? (sellerReady ? <form action={payOrder}><input type="hidden" name="orderId" value={o.id} /><button className="primary">Pay {money(o.currency, due.amount)}</button></form>
                : <p className="muted small">{seller.name} hasn’t finished setting up payments yet. Try again later or message them.</p>)
              : <p className="muted small">Online payment isn’t switched on yet. Pay {seller.name} directly (M-Pesa or bank) and they will record it here.</p>
          ) : null}
          {isSeller && due.amount && !online && o.status !== "cancelled" ? (
            <form action={markPaidOffline}><input type="hidden" name="orderId" value={o.id} /><button className="secondary">Record {money(o.currency, due.amount)} received</button></form>
          ) : null}
          {payments.filter((p) => p.status === "success").map((p) => <p key={p.id} className="small muted">{formatDate(p.paidAt ?? p.createdAt)} · {money(p.currency, p.amountMinor)} · {p.method === "offline" ? "paid directly" : `online${p.channel ? ` (${p.channel})` : ""}`}</p>)}
          {isSeller && payments.some((p) => p.status === "success" && p.method === "paystack") ? <p className="small muted">Printopia’s commission ({o.commissionBps / 100}%) is deducted by Paystack; the rest settles to your account.</p> : null}
        </section>
      </div>

      {o.status !== "cancelled" && o.status !== "completed" ? (
        <section className="ws-panel order-next">
          <h2>Next step</h2>
          {waitingFor && waitingFor !== role && role !== "staff" ? <p className="muted">Waiting for {waitingFor === "buyer" ? buyer.name : seller.name}.</p> : null}
          {isBuyer && o.status === "awaiting_approval" ? <div className="inline-actions"><Step orderId={o.id} step="approve" label="Approve for production" primary /><Step orderId={o.id} step="changes" label="Ask for changes" note="What should change?" /></div> : null}
          {isBuyer && o.status === "dispatched" ? <Step orderId={o.id} step="received" label="I’ve received my order" primary /> : null}
          {isSeller && o.status === "in_progress" && print && !needsApproval ? <Step orderId={o.id} step="start" label="Start production" primary /> : null}
          {isSeller && o.status === "in_progress" && print && needsApproval ? <p className="muted small">{o.designMode === "request" ? "Design the artwork, then send the proof below for approval." : "Make the sample, then send photos below for approval."}</p> : null}
          {isSeller && o.status === "in_production" ? <Step orderId={o.id} step="ready" label="Mark ready" primary /> : null}
          {isSeller && ((print && o.status === "ready") || (!print && o.status === "in_progress")) ? (
            o.paidMinor >= o.totalMinor ? <Step orderId={o.id} step="dispatch" label={o.delivery === "deliver" ? "Mark dispatched" : "Mark collected"} primary /> : <p className="muted small">Hand it over once the balance is paid.</p>
          ) : null}
          {isBuyer && o.status === "awaiting_payment" ? <Step orderId={o.id} step="cancelBuyer" label="Cancel order" /> : null}
          {isSeller && ["awaiting_payment", "in_progress", "awaiting_approval"].includes(o.status) ? <details className="order-cancel"><summary>Cancel this order</summary><Step orderId={o.id} step="cancelSeller" label="Cancel order" note="Reason (sent to the buyer)" /></details> : null}
        </section>
      ) : null}

      {print && isSeller && o.status === "in_progress" ? <OrderFilesForm orderId={o.id} seller proofStep /> : null}
      {print && isBuyer && ["awaiting_payment", "in_progress", "awaiting_approval"].includes(o.status) ? <OrderFilesForm orderId={o.id} seller={false} proofStep={false} /> : null}

      {files.length ? (
        <section className="ws-panel">
          <h2>Files</h2>
          <ul className="ws-list">{files.map((f) => <li key={f.id}><a href={`/orders/files/${f.id}`}>{f.filename}</a><span className="muted small">{f.purpose === "proof" ? "Proof / sample" : "Design"} · {size(f.sizeBytes)} · {formatDate(f.createdAt)}</span></li>)}</ul>
        </section>
      ) : null}

      {isBuyer && o.status === "completed" && !review ? <OrderReviewForm orderId={o.id} business={seller.name} /> : null}
      {review ? <section className="ws-panel"><h2>Review</h2><p><span className="stars">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span></p>{review.body ? <p className="pre">{review.body}</p> : null}</section> : null}

      <section className="ws-panel">
        <h2>Timeline</h2>
        <ol className="order-timeline">{events.map(({ e, by }) => (
          <li key={e.id}><b>{EVENT_LABEL[e.type] ?? e.type}</b> <span className="muted small">{formatDate(e.createdAt)}{by ? ` · ${by}` : ""}</span>{e.note ? <p className="pre small">{e.note}</p> : null}</li>
        ))}</ol>
      </section>
    </>
  );
}
