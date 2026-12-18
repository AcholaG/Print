import "server-only";
import { after } from "next/server";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { appUrl, layout, sendEmail } from "@/lib/email";
import { pushToUsers } from "@/lib/push";

/**
 * Transactional notifications to an organization's people: verified addresses that have notifications on.
 * Sent after the response (next/server `after`), so a slow or failed email never blocks or breaks the action.
 * These are account notifications about the recipient's own work, never marketing.
 */
/** Everyone in these organizations, for push (the app asks permission on the phone; no email setting applies). */
async function members(orgIds: string[]) {
  return db.select({ orgId: schema.memberships.orgId, userId: schema.memberships.userId }).from(schema.memberships).where(inArray(schema.memberships.orgId, orgIds));
}

async function recipients(orgIds: string[]) {
  if (!orgIds.length) return [] as { orgId: string; email: string; name: string }[];
  return db.select({ orgId: schema.memberships.orgId, email: schema.users.email, name: schema.users.name })
    .from(schema.memberships).innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
    .where(and(inArray(schema.memberships.orgId, orgIds), isNotNull(schema.users.emailVerifiedAt), eq(schema.users.emailNotifications, true)));
}

type Note = { subject: string; heading: string; lines: string[]; button: { label: string; path: string } };

function deliver(orgIds: string[], note: Note | ((orgId: string) => Note)) {
  after(async () => {
    try {
      const people = await recipients(orgIds);
      for (const p of people) {
        const n = typeof note === "function" ? note(p.orgId) : note;
        const { html, text } = layout({ heading: n.heading, lines: n.lines, button: { label: n.button.label, url: appUrl(n.button.path) },
          footer: "You can turn these emails off under Account in your workspace." });
        await sendEmail({ to: [p.email], subject: n.subject, html, text }).catch((e) => console.error("[notify]", e instanceof Error ? e.message : e));
      }
    } catch (e) { console.error("[notify]", e instanceof Error ? e.message : e); }
    // The same notification on the app, for members with a phone signed in.
    try {
      if (!orgIds.length) return;
      const people = await members(orgIds);
      const orgOf = new Map(people.map((p) => [p.userId, p.orgId]));
      await pushToUsers(people.map((p) => p.userId), (userId) => {
        const n = typeof note === "function" ? note(orgOf.get(userId)!) : note;
        return { title: n.heading, body: n.lines[0] ?? n.subject, path: n.button.path };
      });
    } catch (e) { console.error("[push]", e instanceof Error ? e.message : e); }
  });
}

/** A new quotation arrived (not an update). Only the owner hears about it; amounts are never emailed to others. */
export function notifyNewBid(op: { id: string; title: string; orgId: string }, bidderName: string) {
  deliver([op.orgId], { subject: `New quotation: ${op.title}`, heading: "You have a new quotation", lines: [`${bidderName} sent a quotation for “${op.title}”.`, "Compare it with the others side by side in your workspace."], button: { label: "Compare quotations", path: `/workspace/requests/${op.id}` } });
}

/** Award outcome to every bidder: the winner and those not selected. No prices are shared. */
export async function notifyAward(opportunityId: string) {
  const rows = await db.select({ orgId: schema.bids.orgId, status: schema.bids.status, title: schema.opportunities.title, owner: schema.organizations.name })
    .from(schema.bids).innerJoin(schema.opportunities, eq(schema.opportunities.id, schema.bids.opportunityId))
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.opportunities.orgId))
    .where(and(eq(schema.bids.opportunityId, opportunityId), sql`${schema.bids.status} in ('awarded','not_selected')`));
  if (!rows.length) return;
  const by = new Map(rows.map((r) => [r.orgId, r]));
  deliver(rows.map((r) => r.orgId), (orgId) => {
    const r = by.get(orgId)!;
    return r.status === "awarded"
      ? { subject: `You won: ${r.title}`, heading: "Your quotation was selected", lines: [`${r.owner} awarded “${r.title}” to you.`, "Message them to confirm the order. When the work is delivered they will mark it completed and can rate you."], button: { label: "Open your quotations", path: "/workspace/quotes" } }
      : { subject: `Decision made: ${r.title}`, heading: "Another quotation was selected", lines: [`${r.owner} awarded “${r.title}” to another business. Thank you for quoting.`], button: { label: "Find more work", path: "/jobs" } };
  });
}

export function notifyMessage(toOrgId: string, fromName: string) {
  deliver([toOrgId], { subject: `New message from ${fromName}`, heading: "You have a new message", lines: [`${fromName} sent you a message.`], button: { label: "Read the message", path: "/messages" } });
}

export function notifyReview(revieweeOrgId: string, reviewerName: string, rating: number, title: string) {
  deliver([revieweeOrgId], { subject: `New ${rating}-star review`, heading: "You have a new review", lines: [`${reviewerName} rated your work on “${title}” ${rating} out of 5.`], button: { label: "See your profile", path: "/workspace" } });
}

export function notifyVerification(orgId: string, approved: boolean, note: string | null) {
  deliver([orgId], approved
    ? { subject: "Your business is verified", heading: "Verification approved", lines: ["We checked your registration details and your profile now shows that the business is verified."], button: { label: "See your profile", path: "/workspace" } }
    : { subject: "About your verification request", heading: "We couldn't verify the business yet", lines: [note ? `Our note: ${note}` : "The details or document didn't match.", "You can send a new request with corrected details."], button: { label: "Open verification", path: "/workspace/verification" } });
}

/** Invited to bid. Says who invited them and when it closes; the tender's details are on Printopia, never in the email. */
export function notifyInvited(op: { id: string; title: string; closesOn: string }, ownerName: string, orgIds: string[]) {
  deliver(orgIds, { subject: `Invitation to bid: ${op.title}`, heading: "You're invited to bid", lines: [`${ownerName} invited your business to bid on “${op.title}”.`, `Bids close on ${op.closesOn}. Only invited businesses can see this tender, and your bid is private to ${ownerName}.`], button: { label: "Open the tender", path: `/opportunities/${op.id}` } });
}

/** Order updates to the other side of an order. No prices other than what this side already agreed to. */
export function notifyOrder(orgId: string, o: { id: string; number: number; title: string }, what: string, detail?: string) {
  deliver([orgId], { subject: `Order #${o.number}: ${what}`, heading: what, lines: [`${o.title} (order #${o.number}).`, ...(detail ? [detail] : [])], button: { label: "Open the order", path: `/workspace/orders/${o.id}` } });
}
