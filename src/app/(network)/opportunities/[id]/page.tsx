import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { Notice } from "@/components/ui";
import { ReportButton, SaveButton } from "@/components/network/Buttons";
import { BidForm } from "@/components/forms/WorkForms";
import { withdrawBid } from "@/app/actions/network";
import { ACCOUNT, canBid, eligibleBidder, OPPORTUNITY } from "@/lib/accounts";
import { BidPrice } from "@/components/BidPrice";
import { canView, isOpen, opportunity, ownBid } from "@/lib/data/opportunities";
import { formatDate, money } from "@/lib/format";
import { viewerContext, type Search } from "@/lib/viewer";

const BID_STATUS = { submitted: "Sent", withdrawn: "Withdrawn", awarded: "Awarded to you", not_selected: "Not selected" } as const;

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const row = await opportunity((await params).id);
  // Invite-only tenders never put their title or specifications in metadata, and are never indexed.
  if (row?.op.visibility === "invited") return { title: "Private tender | Printopia", robots: { index: false } };
  return row ? { title: `${row.op.title} | Printopia`, description: row.op.specifications.slice(0, 160) } : {};
}

export default async function OpportunityPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const row = await opportunity(id);
  if (!row) notFound();
  const { op, owner } = row;
  const { s, saved } = await viewerContext();
  // Hidden by moderation or owner suspended: only the owner and Printopia staff can still open it.
  if ((op.hiddenAt || owner.suspendedAt) && s?.org.id !== op.orgId && !s?.user.isAdmin) notFound();
  // Invite-only: the owner, invited businesses and staff; for everyone else it does not exist. Signed-out visitors
  // (an invited printer following the email) are asked to sign in first; nothing about the tender is shown.
  if (op.visibility === "invited" && !s) redirect(`/sign-in?next=/opportunities/${op.id}`);
  if (!(await canView(op, s ? { orgId: s.org.id, isAdmin: s.user.isAdmin } : null))) notFound();
  const inviteOnly = op.visibility === "invited";
  const meta = OPPORTUNITY[op.kind];
  const mine = s?.org.id === op.orgId;
  const bid = s && !mine ? await ownBid(op.id, s.org.id) : null;
  const open = isOpen(op);
  const eligible = s ? canBid(s.org.kind, op.kind, op.tenderAudience) : false;
  return (
    <>
      <p className="crumbs">{inviteOnly ? <Link href={mine ? "/workspace/requests" : "/workspace"}>{mine ? "Requests" : "Workspace"}</Link> : <Link href={meta.path}>{meta.plural}</Link>} / {op.title}</p>
      {inviteOnly ? <Notice>{mine ? "Invite-only tender: only the businesses you invited can see it." : `You were invited to bid. Only invited businesses can see this tender, and your ${meta.bidLabel} is private to ${owner.name}.`}</Notice> : null}
      {sp.reported ? <Notice>Thank you. Printopia staff will review your report.</Notice> : null}
      {op.hiddenAt ? <Notice tone="warn">Hidden from the network by Printopia moderation.</Notice> : null}
      {sp.sent ? <Notice>Your {meta.bidLabel} was sent. Only {owner.name} can see it.</Notice> : null}
      <article className="card job">
        <div className="split"><span className="tag">{meta.label}{op.kind === "tender" && op.tenderAudience === "supplier" ? " · for suppliers" : ""}{inviteOnly ? " · Invite only" : ""}{op.source === "industrial_journal" ? " · via Industrial Journal" : ""}</span>{s ? <span className="inline-actions">{inviteOnly ? null : <SaveButton type="opportunity" id={op.id} saved={saved.has(op.id)} back={`/opportunities/${op.id}`} />}{!mine ? <ReportButton type="opportunity" id={op.id} back={`/opportunities/${op.id}`} /> : null}</span> : null}</div>
        <h1 className="detail-title">{op.title}</h1>
        <p className="muted">{mine ? "Your request" : <Link href={`/companies/${owner.slug}`}>{owner.name}</Link>} · {ACCOUNT[owner.kind].label} · {op.location}</p>
        <p className="pre">{op.specifications}</p>
        <div className="job-meta">
          <span><b>Quantity</b>{op.quantity}</span>
          <span><b>Closes</b>{formatDate(op.closesOn)}</span>
          <span><b>Budget</b>{op.budgetMinor ? money(op.currency, op.budgetMinor) : "Open to quotations"}</span>
        </div>
        <div className="split">
          <span className={`status ${open ? "" : "closed"}`}>{op.status === "awarded" ? "Awarded" : open ? "Open" : "Closed"}</span>
          {s && !mine ? <Link className="secondary" href={`/messages?to=${op.orgId}`}>Ask {owner.name} a question</Link> : null}
        </div>
      </article>

      {mine ? (
        <div className="card padded stack"><p>This is your request. Quotations are private to you.</p><Link className="primary fit" href={`/workspace/requests/${op.id}`}>Compare quotations</Link></div>
      ) : !s ? (
        <div className="card padded stack"><p>{ACCOUNT[eligibleBidder(op.kind, op.tenderAudience)].plural} can {meta.bidLabel === "bid" ? "bid" : "quote"} on this.</p><div className="actions"><Link className="primary" href={`/sign-in?next=/opportunities/${op.id}`}>Sign in</Link><Link className="secondary" href="/sign-up">Create an account</Link></div></div>
      ) : bid && (bid.status !== "submitted" || !open) ? (
        <div className="card padded stack">
          <h2>Your {meta.bidLabel}</h2>
          <p><BidPrice bid={bid} /> · {bid.leadTimeDays} days · <span className="tag">{BID_STATUS[bid.status]}</span></p>
          <p className="pre">{bid.details}</p>
        </div>
      ) : open && eligible ? (
        <>
          <BidForm opportunityId={op.id} currency={op.currency} label={meta.bidLabel} allowPromotion={s.org.kind === "supplier"} existing={bid ? { amount: String((bid.regularAmountMinor ?? bid.amountMinor) / 100), promotionalAmount: bid.regularAmountMinor === null ? "" : String(bid.amountMinor / 100), leadTimeDays: bid.leadTimeDays, details: bid.details } : undefined} />
          {bid ? <form action={withdrawBid}><input type="hidden" name="opportunityId" value={op.id} /><button className="text-btn danger">Withdraw my {meta.bidLabel}</button></form> : null}
        </>
      ) : open ? (
        <p className="card padded muted">Only {ACCOUNT[eligibleBidder(op.kind, op.tenderAudience)].plural.toLowerCase()} can {meta.bidLabel === "bid" ? "bid" : "quote"} on {meta.plural.toLowerCase()}.</p>
      ) : <p className="card padded muted">This opportunity is no longer taking {meta.bidLabel}s.</p>}
    </>
  );
}
