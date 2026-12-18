import { notFound, route, uuidParam } from "@/lib/api/http";
import { bidOut, opportunityCard } from "@/lib/api/present";
import { canBid } from "@/lib/accounts";
import { getSession } from "@/lib/auth";
import { bidsForOwner, canView, invitationsFor, isOpen, opportunity, ownBid, reviewFor } from "@/lib/data/opportunities";

export const dynamic = "force-dynamic";

/**
 * GET: one opportunity. The owner also gets every bid and the invitations; a bidder gets only its own bid.
 * Invite-only tenders don't exist for anyone else (404), so nothing leaks.
 */
export const GET = route<{ id: string }>(async (_, { id }) => {
  const row = await opportunity(uuidParam(id, "That opportunity"));
  const s = await getSession();
  if (!row || ((row.op.hiddenAt || row.owner.suspendedAt) && !s?.user.isAdmin)) throw notFound("That opportunity");
  if (!(await canView(row.op, s ? { orgId: s.org.id, isAdmin: s.user.isAdmin } : null))) throw notFound("That opportunity");
  const owner = !!s && s.org.id === row.op.orgId;
  const [bids, invitations, mine, review] = await Promise.all([
    owner ? bidsForOwner(row.op.id, s.org.id) : Promise.resolve([]),
    owner && row.op.visibility === "invited" ? invitationsFor(row.op.id) : Promise.resolve([]),
    s && !owner ? ownBid(row.op.id, s.org.id) : Promise.resolve(null),
    owner ? reviewFor(row.op.id) : Promise.resolve(null),
  ]);
  return {
    opportunity: opportunityCard(row.op, row.owner),
    open: isOpen(row.op),
    viewer: { owner, canBid: !!s && !owner && isOpen(row.op) && canBid(s.org.kind, row.op.kind, row.op.tenderAudience), promotionAllowed: s?.org.kind === "supplier" },
    ownBid: mine ? bidOut(mine) : null,
    bids: bids.map((b) => ({ ...bidOut(b.bid), bidder: { id: b.bid.orgId, name: b.bidder.name, slug: b.bidder.slug } })),
    invitations: invitations.map((i) => ({ org: i.org, answered: i.answered, invitedAt: i.invitedAt })),
    review: review ? { rating: review.rating, body: review.body, createdAt: review.createdAt } : null,
    awardedBidId: owner ? row.op.awardedBidId : null,
  };
});
