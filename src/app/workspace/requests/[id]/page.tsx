import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { awardBid, setOpportunityStatus } from "@/app/actions/network";
import { ACCOUNT, OPPORTUNITY } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { bidsForOwner, isOpen, opportunity } from "@/lib/data/opportunities";
import { formatDate, money, plural } from "@/lib/format";

/** One of your requests: the Industrial Journal RFQ comparison template (price, lead time, award). */
export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; awarded?: string }> }) {
  const s = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const row = await opportunity(id);
  if (!row || row.op.orgId !== s.org.id) notFound();
  const { op } = row;
  const quotes = await bidsForOwner(op.id, s.org.id);
  const meta = OPPORTUNITY[op.kind];
  const lowest = quotes[0]?.bid.id;
  const fastest = [...quotes].sort((a, b) => a.bid.leadTimeDays - b.bid.leadTimeDays)[0]?.bid.id;
  const amounts = quotes.map((q) => q.bid.amountMinor);
  const average = amounts.length ? Math.round(amounts.reduce((a, b) => a + b, 0) / amounts.length) : 0;
  const open = isOpen(op);
  const statusLabel = op.status === "awarded" ? "Awarded" : open ? "Open" : op.status === "cancelled" ? "Cancelled" : "Closed";
  return (
    <>
      <p className="crumbs"><Link href="/workspace/requests">Requests</Link> / {op.title}</p>
      {sp.created ? <Notice>Posted. {ACCOUNT[meta.bidders].plural} can now see it and send {meta.bidLabel}s.</Notice> : null}
      {sp.awarded ? <Notice>Awarded. Message the winner to confirm the order.</Notice> : null}
      <PageHead title={op.title} intro={`${meta.label} · ${statusLabel} · closes ${formatDate(op.closesOn)} · ${op.quantity} · deliver to ${op.location}${op.budgetMinor ? ` · budget ${money(op.currency, op.budgetMinor)}` : ""}`}
        action={
          <div className="inline-actions">
            {op.status !== "awarded" ? (
              <form action={setOpportunityStatus} className="inline-actions">
                <input type="hidden" name="id" value={op.id} />
                {op.status === "open" ? <><button className="secondary" name="status" value="closed">Close to new {meta.bidLabel}s</button><button className="secondary" name="status" value="cancelled">Cancel</button></> : <button className="secondary" name="status" value="open">Reopen</button>}
              </form>
            ) : null}
            <Link className="secondary" href={`/opportunities/${op.id}`}>Public page</Link>
          </div>
        } />
      <p className="pre">{op.specifications}</p>

      <h2 className="ws-h2">Compare {meta.bidLabel}s</h2>
      {quotes.length ? (
        <>
          <div className="table-scroll">
            <table className="ws-table ws-compare">
              <thead><tr><th scope="col">From</th><th scope="col">Price</th><th scope="col">Lead time</th><th scope="col">Terms</th><th scope="col"><span className="vh">Award</span></th></tr></thead>
              <tbody>{quotes.map(({ bid, bidder }) => (
                <tr key={bid.id} className={op.awardedBidId === bid.id ? "won" : ""}>
                  <th scope="row"><Link href={`/companies/${bidder.slug}`}>{bidder.name}</Link>{op.awardedBidId === bid.id ? <> <span className="badge ok">Awarded</span></> : null}</th>
                  <td>{money(bid.currency, bid.amountMinor)}{bid.id === lowest && quotes.length > 1 ? <> <span className="ws-flag">Lowest</span></> : null}</td>
                  <td>{plural(bid.leadTimeDays, "day")}{bid.id === fastest && quotes.length > 1 ? <> <span className="ws-flag">Fastest</span></> : null}</td>
                  <td className="pre small">{bid.details}</td>
                  <td>{op.status === "open" || op.status === "closed" ? <form action={awardBid}><input type="hidden" name="id" value={op.id} /><input type="hidden" name="bidId" value={bid.id} /><button className="primary small">Award</button></form> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {quotes.length > 1 ? <aside className="ws-insight"><b>Summary</b><p>Average {money(op.currency, average)}; the spread between highest and lowest is {money(op.currency, amounts[amounts.length - 1] - amounts[0])}. Worked out from the {meta.bidLabel}s above; the decision is yours.</p></aside> : null}
        </>
      ) : <p className="muted">No {meta.bidLabel}s yet. They appear here as {ACCOUNT[meta.bidders].plural.toLowerCase()} respond.</p>}
    </>
  );
}
