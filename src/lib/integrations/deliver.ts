import "server-only";
import { and, eq, isNull, lte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { ijEnabled, ijSecret } from "./ij";
import { signedHeaders } from "./sign";

/**
 * Deliver queued integration_events to Industrial Journal (IJ_EVENTS_URL), signed with the shared secret. Retries with
 * back-off (5 min, 10, 20 … capped at 12 h) up to MAX_ATTEMPTS. Events carry references only; IJ reads the tender
 * back (GET /api/integrations/ij/tenders/<ref>) before acting.
 */
const MAX_ATTEMPTS = 12;

export async function deliverEvents(limit = 20) {
  const url = process.env.IJ_EVENTS_URL?.trim();
  if (!url || !ijEnabled()) return { sent: 0, failed: 0, skipped: true };
  const due = await db.select().from(schema.integrationEvents)
    .where(and(isNull(schema.integrationEvents.deliveredAt), lte(schema.integrationEvents.nextAttemptAt, new Date()), sql`${schema.integrationEvents.attempts} < ${MAX_ATTEMPTS}`))
    .orderBy(schema.integrationEvents.createdAt).limit(limit);
  let sent = 0, failed = 0;
  const path = new URL(url).pathname;
  for (const e of due) {
    const body = JSON.stringify({ id: e.id, kind: e.kind, payload: e.payload, created_at: e.createdAt });
    let error: string | null = null;
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...signedHeaders(ijSecret(), "POST", path, body) }, body, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) error = `HTTP ${res.status}`;
    } catch (err) { error = err instanceof Error ? err.message : String(err); }
    if (!error) {
      sent++;
      await db.update(schema.integrationEvents).set({ deliveredAt: new Date(), attempts: e.attempts + 1, lastError: null }).where(eq(schema.integrationEvents.id, e.id));
    } else {
      failed++;
      const wait = Math.min(5 * 2 ** e.attempts, 720);
      await db.update(schema.integrationEvents).set({ attempts: e.attempts + 1, lastError: error.slice(0, 300), nextAttemptAt: new Date(Date.now() + wait * 60_000) }).where(eq(schema.integrationEvents.id, e.id));
    }
  }
  return { sent, failed, skipped: false };
}
