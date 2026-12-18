import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { canBid, canPost, currencies, OPPORTUNITY, regions, type TenderAudience } from "@/lib/accounts";
import type { Session } from "@/lib/auth";
import { canShortlist } from "@/lib/data/shortlists";
import { UserError } from "@/lib/errors";
import { today } from "@/lib/format";
import { onBidSubmitted } from "@/lib/integrations/events";
import { notifyInvited, notifyMessage, notifyNewBid, notifyReview } from "@/lib/notify";

// Posting opportunities, bidding and reviewing, shared by the website's server actions and the app's API.
// Callers check gateWrite first. Problems the person can fix throw UserError.

export const opportunityInput = z.object({
  kind: z.enum(["print_job", "tender", "trade_printing", "supply_request"]),
  tenderAudience: z.enum(["", "printer", "supplier"]).default(""),
  title: z.string().trim().min(4, "Enter a title.").max(140),
  specifications: z.string().trim().min(10, "Describe what you need.").max(5000),
  quantity: z.string().trim().min(1, "Enter a quantity.").max(80),
  location: z.enum(regions as [string, ...string[]]),
  currency: z.enum(currencies as [string, ...string[]]),
  closesOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a closing date."),
});
export type OpportunityInput = z.infer<typeof opportunityInput> & { budgetMinor: number | null; inviteOnly: boolean; invite: string[] };

class NoInvitees extends Error {}

/** Post a print job, tender, trade printing or supply request. Returns its id. */
export async function postOpportunity(s: Session, p: OpportunityInput) {
  if (!canPost(s.org.kind, p.kind)) throw new UserError(`Your account type cannot post a ${OPPORTUNITY[p.kind].label.toLowerCase()}.`);
  if (p.closesOn <= today()) throw new UserError("Choose a date after today.", { closesOn: "Choose a date after today." });
  const tenderAudience: TenderAudience = p.kind === "tender" && p.tenderAudience === "supplier" ? "supplier" : "printer";
  // Invite-only: tenders from corporate clients, to businesses on their shortlist (at least one).
  const inviteOnly = p.inviteOnly && p.kind === "tender" && canShortlist(s.org.kind);
  const invite = p.invite.filter((x) => /^[0-9a-f-]{36}$/i.test(x));
  if (inviteOnly && !invite.length) throw new UserError("Choose at least one business from your shortlist to invite.", { invite: "Choose at least one business from your shortlist to invite." });
  const row = {
    orgId: s.org.id, createdBy: s.user.id, kind: p.kind, title: p.title, specifications: p.specifications,
    quantity: p.quantity, location: p.location, currency: p.currency, budgetMinor: p.budgetMinor, closesOn: p.closesOn,
    tenderAudience, visibility: inviteOnly ? "invited" as const : "public" as const,
  };
  let invited: string[] = [];
  const id = await db.transaction(async (tx) => {
    const [made] = await tx.insert(schema.opportunities).values(row).returning({ id: schema.opportunities.id });
    if (invite.length && p.kind === "tender" && canShortlist(s.org.kind)) {
      // Only businesses on this organization's own shortlist, of the tender's audience, can be invited.
      invited = ((await tx.execute(sql`insert into opportunity_invitations (opportunity_id, org_id, invited_by)
        select ${made.id}, sl.member_org_id, ${s.user.id} from shortlists sl
          join organizations m on m.id = sl.member_org_id and m.kind::text = ${tenderAudience} and m.suspended_at is null
        where sl.org_id = ${s.org.id} and sl.member_org_id in (${sql.join(invite.map((x) => sql`${x}`), sql`, `)})
        on conflict do nothing returning org_id`)).rows as { org_id: string }[]).map((r) => r.org_id);
      if (inviteOnly && !invited.length) throw new NoInvitees();
    }
    return made.id;
  }).catch((e) => { if (e instanceof NoInvitees) return null; throw e; });
  if (!id) throw new UserError("None of those businesses is on your shortlist any more. Choose again.", { invite: "None of those businesses is on your shortlist any more." });
  if (invited.length) notifyInvited({ id, title: p.title, closesOn: p.closesOn }, s.org.name, invited);
  return id;
}

export type BidInput = { standardMinor: number; promotionalMinor: number | null; leadTimeDays: number; details: string };

/** Submit (or replace) this organization's bid. Bids stay private to the bidder and the opportunity owner. */
export async function placeBid(s: Session, opportunityId: string, b: BidInput) {
  if (!Number.isSafeInteger(b.standardMinor) || b.standardMinor <= 0) throw new UserError("Enter a positive price.", { amount: "Enter a positive price with up to two decimal places." });
  if (!Number.isInteger(b.leadTimeDays) || b.leadTimeDays < 1 || b.leadTimeDays > 365) throw new UserError("Lead time must be 1–365 days.", { leadTimeDays: "Whole days, 1–365." });
  if (b.details.trim().length < 5) throw new UserError("Add your specifications and terms.", { details: "Add your specifications and terms." });
  // Suppliers may offer a promotional price below their standard price; the buyer sees both.
  const promo = b.promotionalMinor;
  if (promo != null && (promo <= 0 || promo >= b.standardMinor || s.org.kind !== "supplier")) {
    throw new UserError("A supplier promotion must be positive and lower than the standard price.", { promotionalAmount: "A supplier promotion must be positive and lower than the standard price." });
  }
  const result = await db.transaction(async (tx) => {
    // Lock the opportunity so an award or closure can't race a change to the price.
    const [o] = await tx.select().from(schema.opportunities).where(eq(schema.opportunities.id, opportunityId)).for("update");
    if (!o || o.hiddenAt || o.status !== "open" || o.closesOn < today()) return { error: "This opportunity is no longer taking quotations." };
    const [owner] = await tx.select({ suspendedAt: schema.organizations.suspendedAt }).from(schema.organizations).where(eq(schema.organizations.id, o.orgId));
    if (!owner || owner.suspendedAt) return { error: "This opportunity is no longer taking quotations." };
    if (o.orgId === s.org.id) return { error: "You cannot quote on your own request." };
    if (!canBid(s.org.kind, o.kind, o.tenderAudience)) return { error: "Your account type cannot quote on this." };
    if (o.visibility === "invited") {
      const [invite] = await tx.select({ orgId: schema.opportunityInvitations.orgId }).from(schema.opportunityInvitations)
        .where(and(eq(schema.opportunityInvitations.opportunityId, o.id), eq(schema.opportunityInvitations.orgId, s.org.id)));
      if (!invite) return { error: "This tender is by invitation only." };
    }
    // One bid per organization; resubmitting replaces it while the opportunity is open.
    const quotation = { amountMinor: promo ?? b.standardMinor, regularAmountMinor: promo ? b.standardMinor : null, currency: o.currency, leadTimeDays: b.leadTimeDays, details: b.details.trim().slice(0, 3000), submittedBy: s.user.id };
    const [saved] = await tx.insert(schema.bids).values({ opportunityId, orgId: s.org.id, ...quotation })
      .onConflictDoUpdate({ target: [schema.bids.opportunityId, schema.bids.orgId], set: { ...quotation, status: "submitted", updatedAt: new Date() } })
      .returning({ id: schema.bids.id, inserted: sql<boolean>`(xmax = 0)` });
    return { o, saved };
  });
  if ("error" in result) throw new UserError(result.error!, undefined, 409);
  if (result.saved.inserted) { notifyNewBid(result.o, s.org.name); await onBidSubmitted(result.o, result.saved.id); }
  return { bidId: result.saved.id, updated: !result.saved.inserted };
}

export async function withdrawOwnBid(s: Session, opportunityId: string) {
  const done = await db.update(schema.bids).set({ status: "withdrawn", updatedAt: new Date() })
    .where(and(eq(schema.bids.opportunityId, opportunityId), eq(schema.bids.orgId, s.org.id), eq(schema.bids.status, "submitted"))).returning({ id: schema.bids.id });
  return done.length > 0;
}

/** One review per completed job, by the buyer, of the business that was awarded it. A single statement does the checks. */
export async function reviewJob(s: Session, opportunityId: string, rating: number, body: string) {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new UserError("Choose a rating.", { rating: "Choose a rating." });
  const rows = await db.execute(sql`
    insert into reviews (opportunity_id, reviewer_org_id, reviewee_org_id, reviewer_user_id, rating, body)
    select o.id, o.org_id, b.org_id, ${s.user.id}, ${rating}, ${body.trim().slice(0, 2000)}
    from opportunities o join bids b on b.id = o.awarded_bid_id
    where o.id = ${opportunityId} and o.org_id = ${s.org.id} and o.status = 'awarded' and o.completed_at is not null
    on conflict (opportunity_id) do nothing
    returning reviewee_org_id, (select title from opportunities where id = ${opportunityId}) as title`);
  if (!rows.rows.length) throw new UserError("This job can't be reviewed: it isn't completed, or it already has a review.", undefined, 409);
  const r = rows.rows[0] as { reviewee_org_id: string; title: string };
  notifyReview(r.reviewee_org_id, s.org.name, rating, r.title);
}

/** Send a message from this organization to another. */
export async function sendOrgMessage(s: Session, toOrgId: string, body: string) {
  const text = body.trim();
  if (!text) throw new UserError("Write a message.", { body: "Write a message." });
  if (toOrgId === s.org.id) throw new UserError("Choose another organization.", { to: "Choose another organization." });
  const [to] = await db.select({ id: schema.organizations.id }).from(schema.organizations).where(eq(schema.organizations.id, toOrgId)).limit(1);
  if (!to) throw new UserError("Choose who to write to.", { to: "Choose who to write to." }, 404);
  const [m] = await db.insert(schema.messages).values({ fromOrgId: s.org.id, toOrgId, senderUserId: s.user.id, body: text.slice(0, 5000) }).returning({ id: schema.messages.id, createdAt: schema.messages.createdAt });
  notifyMessage(toOrgId, s.org.name);
  return m;
}
