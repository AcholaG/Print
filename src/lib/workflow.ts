import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { onAwarded, onCompleted } from "@/lib/integrations/events";
import { notifyAward } from "@/lib/notify";

/**
 * Decisions on an opportunity, shared by the workspace (server actions) and the Industrial Journal API, so both paths
 * follow the same rules. Each takes the owner organization and only acts on that organization's opportunity.
 */

/** Award one submitted bid. The conditional update is the claim: it succeeds once, on an unawarded opportunity. */
export async function awardOpportunity(opportunityId: string, ownerOrgId: string, bidId: string) {
  const awarded = await db.transaction(async (tx) => {
    const [o] = await tx.update(schema.opportunities).set({ status: "awarded", awardedBidId: bidId })
      .where(and(eq(schema.opportunities.id, opportunityId), eq(schema.opportunities.orgId, ownerOrgId), sql`${schema.opportunities.status} in ('open','closed')`,
        sql`exists (select 1 from bids b where b.id = ${bidId} and b.opportunity_id = ${opportunityId} and b.status = 'submitted')`))
      .returning({ id: schema.opportunities.id });
    if (!o) return false;
    await tx.update(schema.bids).set({ status: sql`case when ${schema.bids.id} = ${bidId} then 'awarded'::bid_status else 'not_selected'::bid_status end`, updatedAt: new Date() })
      .where(and(eq(schema.bids.opportunityId, opportunityId), eq(schema.bids.status, "submitted")));
    return true;
  });
  if (awarded) {
    await notifyAward(opportunityId);
    await onAwarded(opportunityId);
  }
  return awarded;
}

/** Open, close or cancel. Never after an award. */
export async function setOpportunityState(opportunityId: string, ownerOrgId: string, status: "open" | "closed" | "cancelled") {
  const rows = await db.update(schema.opportunities).set({ status })
    .where(and(eq(schema.opportunities.id, opportunityId), eq(schema.opportunities.orgId, ownerOrgId), sql`${schema.opportunities.status} <> 'awarded'`))
    .returning({ id: schema.opportunities.id });
  return rows.length > 0;
}

/** The buyer confirms delivery of awarded work. Only completed jobs count towards a business's record. */
export async function completeAwarded(opportunityId: string, ownerOrgId: string) {
  const rows = await db.update(schema.opportunities).set({ completedAt: new Date() })
    .where(and(eq(schema.opportunities.id, opportunityId), eq(schema.opportunities.orgId, ownerOrgId), eq(schema.opportunities.status, "awarded"), isNull(schema.opportunities.completedAt)))
    .returning({ id: schema.opportunities.id });
  if (rows.length) await onCompleted(opportunityId);
  return rows.length > 0;
}
