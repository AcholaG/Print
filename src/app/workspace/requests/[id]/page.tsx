import Link from "next/link";
import { notFound } from "next/navigation";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { awardBid, completeOpportunity, setOpportunityStatus } from "@/app/actions/network";
import { ReviewForm } from "@/components/forms/WorkForms";
import { ACCOUNT, eligibleBidder, OPPORTUNITY } from "@/lib/accounts";
import { BidPrice } from "@/components/BidPrice";
import { requireSession } from "@/lib/auth";
import { bidsForOwner, invitationsFor, isOpen, opportunity, reviewFor } from "@/lib/data/opportunities";
import { canShortlist, shortlistOf } from "@/lib/data/shortlists";
import { inviteToTender } from "@/app/actions/procurement";
import { formatDate, money, plural } from "@/lib/format";

/** One of your requests: the Industrial Journal RFQ comparison template (price, lead time, award). */
export default async function RequestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; awarded?: string; completed?: string; reviewed?: string; invited?: string }> }) {
  const s = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const row = await opportunity(id);
  if (!row || row.op.orgId !== s.org.id) notFound();
  const { op } = row;
  const canInvite = op.kind === "tender" && canShortlist(s.org.kind);
  const [quotes, review, invitations, shortlist] = await Promise.all([bidsForOwner(op.id, s.org.id), op.completedAt ? reviewFor(op.id) : null,
    canInvite ? invitationsFor(op.id) : [], canInvite && isOpen(op) ? shortlistOf(s.org.id) : []]);
  const invitedIds = new Set(invitations.map((i) => i.org.id));
  const toInvite = shortlist.filter(({ org }) => org.kind === op.tenderAudience && !invitedIds.has(org.id));
  const winner = quotes.find((q) => q.bid.id === op.awardedBidId);
  const meta = OPPORTUNITY[op.kind];
  const lowest = quotes[0]?.bid.id;
  const fastest = [...quotes].sort((a, b) => a.bid.leadTimeDays - b.bid.leadTimeDays)[0]?.bid.id;
  const amounts = quotes.map((q) => q.bid.amountMinor);
  const average = amounts.length ? Math.round(amounts.reduce((a, b) => a + b, 0) / amounts.length) : 0;
  const open = isOpen(op);
  const statusLabel = op.completedAt ? "Completed" : op.status === "awarded" ? "Awarded" : open ? "Open" : op.status === "cancelled" ? "Cancelled" : "Closed";
  return (
    <>
      <p className="crumbs"><Link href="/workspace/requests">Requests</Link> / {op.title}</p>
      {sp.created ? <Notice>{op.visibility === "invited" ? `Posted. The businesses you invited have been notified; only they can see it.` : `Posted. ${ACCOUNT[eligibleBidder(op.kind, op.tenderAudience)].plural} can now see it and send ${meta.bidLabel}s.`}</Notice> : null}
      {sp.invited ? <Notice>{Number(sp.invited) ? `Invited ${plural(Number(sp.invited), "more business", "more businesses")}. They have been notified.` : "Nobody new was invited."}</Notice> : null}
      {sp.awarded ? <Notice>Awarded. Message the winner to confirm the order, and mark the job completed when it is delivered.</Notice> : null}
      {sp.completed ? <Notice>Marked completed. It now counts towards {winner?.bidder.name ?? "the business"}’s jobs completed.</Notice> : null}
      {sp.reviewed ? <Notice>Thank you. Your review is on their profile.</Notice> : null}
      <PageHead title={op.title} intro={`${meta.label} · ${statusLabel} · closes ${formatDate(op.closesOn)} · ${op.quantity} · deliver to ${op.location}${op.budgetMinor ? ` · budget ${money(op.currency, op.budgetMinor)}` : ""}`}
        action={
          <div className="inline-actions">
            {op.status !== "awarded" ? (
              <form action={setOpportunityStatus} className="inline-actions">
                <input type="hidden" name="id" value={op.id} />
                {op.status === "open" ? <><button className="secondary" name="status" value="closed">Close to new {meta.bidLabel}s</button><button className="secondary" name="status" value="cancelled">Cancel</button></> : <button className="secondary" name="status" value="open">Reopen</button>}
              </form>
            ) : null}
            <Link className="secondary" href={`/opportunities/${op.id}`}>{op.visibility === "invited" ? "Tender page" : "Public page"}</Link>
          </div>
        } />
      <p className="pre">{op.specifications}</p>

      {op.status === "awarded" && winner ? (
        <section className="ws-panel">
          <h2>Delivery</h2>
          {op.completedAt ? <p>Completed on {formatDate(op.completedAt)} by <Link href={`/companies/${winner.bidder.slug}`}>{winner.bidder.name}</Link>.</p> : (
            <form action={completeOpportunity} className="inline-actions">
              <input type="hidden" name="id" value={op.id} />
              <p className="grow">Awarded to <Link href={`/companies/${winner.bidder.slug}`}>{winner.bidder.name}</Link>. When the work has been delivered, mark it completed so you can rate them.</p>
              <button className="primary">Mark completed</button>
            </form>
          )}
        </section>
      ) : null}
      {op.completedAt && winner ? (review ? (
        <section className="ws-panel" id="review"><h2>Your review</h2><p><span className="stars">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span> {review.hiddenAt ? <span className="muted small">(hidden by moderation)</span> : null}</p>{review.body ? <p className="pre">{review.body}</p> : null}</section>
      ) : <ReviewForm opportunityId={op.id} business={winner.bidder.name} />) : null}

      {canInvite && (invitations.length || op.visibility === "invited") ? (
        <section className="ws-panel">
          <h2>{op.visibility === "invited" ? "Invite only" : "Invited businesses"}</h2>
          <p className="muted small">{op.visibility === "invited" ? "Only these businesses can see this tender and bid." : "These businesses were sent an invitation; the tender is also open to everyone."}</p>
          <ul className="ws-list">{invitations.map((i) => (
            <li key={i.org.id}><span><Link href={`/companies/${i.org.slug}`}>{i.org.name}</Link> <span className="muted small">· {i.org.location.split(",")[0]} · invited {formatDate(i.invitedAt)}</span></span><span className={i.answered ? "tag" : "muted small"}>{i.answered ? `Sent a ${meta.bidLabel}` : "No answer yet"}</span></li>
          ))}</ul>
          {toInvite.length ? (
            <form action={inviteToTender} className="invite-more">
              <input type="hidden" name="opportunityId" value={op.id} />
              <p className="small"><b>Invite more from your shortlist</b></p>
              <div>{toInvite.map(({ org }) => <label key={org.id}><input type="checkbox" name="invite" value={org.id} /> {org.name} <span className="muted small">· {org.location.split(",")[0]}</span></label>)}</div>
              <button className="secondary">Send invitations</button>
            </form>
          ) : isOpen(op) ? <p className="muted small">Everyone eligible on your <Link href="/workspace/shortlist">shortlist</Link> is invited. Add businesses to it from their profiles.</p> : null}
        </section>
      ) : null}
      {canInvite && op.visibility === "public" && !invitations.length && toInvite.length ? (
        <form action={inviteToTender} className="ws-panel invite-more">
          <input type="hidden" name="opportunityId" value={op.id} />
          <h2>Invite businesses</h2>
          <p className="muted small">Send an invitation to businesses on your shortlist, so they don’t miss this tender.</p>
          <div>{toInvite.map(({ org }) => <label key={org.id}><input type="checkbox" name="invite" value={org.id} /> {org.name} <span className="muted small">· {org.location.split(",")[0]}</span></label>)}</div>
          <button className="secondary">Send invitations</button>
        </form>
      ) : null}

      <h2 className="ws-h2">Compare {meta.bidLabel}s</h2>
      {quotes.length ? (
        <>
          <div className="table-scroll">
            <table className="ws-table ws-compare">
              <thead><tr><th scope="col">From</th><th scope="col">Price</th><th scope="col">Lead time</th><th scope="col">Terms</th><th scope="col"><span className="vh">Award</span></th></tr></thead>
              <tbody>{quotes.map(({ bid, bidder }) => (
                <tr key={bid.id} className={op.awardedBidId === bid.id ? "won" : ""}>
                  <th scope="row"><Link href={`/companies/${bidder.slug}`}>{bidder.name}</Link>{op.awardedBidId === bid.id ? <> <span className="badge ok">Awarded</span></> : null}</th>
                  <td><BidPrice bid={bid} />{bid.id === lowest && quotes.length > 1 ? <> <span className="ws-flag">Lowest</span></> : null}</td>
                  <td>{plural(bid.leadTimeDays, "day")}{bid.id === fastest && quotes.length > 1 ? <> <span className="ws-flag">Fastest</span></> : null}</td>
                  <td className="pre small">{bid.details}</td>
                  <td>{op.status === "open" || op.status === "closed" ? <form action={awardBid}><input type="hidden" name="id" value={op.id} /><input type="hidden" name="bidId" value={bid.id} /><button className="primary small">Award</button></form> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {quotes.length > 1 ? <aside className="ws-insight"><b>Summary</b><p>Average {money(op.currency, average)}; the spread between highest and lowest is {money(op.currency, amounts[amounts.length - 1] - amounts[0])}. Worked out from the {meta.bidLabel}s above; the decision is yours.</p></aside> : null}
        </>
      ) : <p className="muted">No {meta.bidLabel}s yet. They appear here as {ACCOUNT[eligibleBidder(op.kind, op.tenderAudience)].plural.toLowerCase()} respond.</p>}
    </>
  );
}
