import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Outbound events for Industrial Journal tenders, queued in integration_events and delivered by the cron
 * (lib/integrations/deliver.ts) with retries. Payloads carry references only: IJ must read the tender's bids
 * back through the signed API before acting. Each insert is a single statement and only matches IJ-sourced
 * opportunities, so calling these for ordinary Printopia opportunities does nothing.
 */
export async function onBidSubmitted(op: { id: string; source: string }, bidId: string) {
  if (op.source !== "industrial_journal") return;
  await db.execute(sql`
    insert into integration_events (target, kind, dedupe_key, payload)
    select 'industrial_journal', 'bid.submitted', 'bid.submitted:' || b.id,
           jsonb_build_object('tender_ref', o.external_ref, 'opportunity_id', o.id)
    from bids b join opportunities o on o.id = b.opportunity_id
    where b.id = ${bidId} and o.source = 'industrial_journal'
    on conflict (dedupe_key) do nothing`);
}

export async function onAwarded(opportunityId: string) {
  await db.execute(sql`
    insert into integration_events (target, kind, dedupe_key, payload)
    select 'industrial_journal', 'tender.awarded', 'tender.awarded:' || o.id,
           jsonb_build_object('tender_ref', o.external_ref, 'opportunity_id', o.id)
    from opportunities o
    where o.id = ${opportunityId} and o.source = 'industrial_journal' and o.status = 'awarded'
    on conflict (dedupe_key) do nothing`);
}

export async function onCompleted(opportunityId: string) {
  await db.execute(sql`
    insert into integration_events (target, kind, dedupe_key, payload)
    select 'industrial_journal', 'tender.completed', 'tender.completed:' || o.id,
           jsonb_build_object('tender_ref', o.external_ref, 'opportunity_id', o.id)
    from opportunities o
    where o.id = ${opportunityId} and o.source = 'industrial_journal' and o.completed_at is not null
    on conflict (dedupe_key) do nothing`);
}
