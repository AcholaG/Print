import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { checkPendingPayments } from "@/lib/billing/paystack";
import { checkPendingOrderPayments } from "@/lib/orders/payments";
import { deliverEvents } from "@/lib/integrations/deliver";

export const dynamic = "force-dynamic";

/**
 * Hourly jobs, called by the Worker's scheduled handler (custom-worker.ts) with CRON_SECRET. Hourly, not more often,
 * so the Neon database can scale to zero between runs.
 */
function authorized(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  const got = req.headers.get("authorization") ?? "";
  if (!secret || secret.length < 32) return false;
  const want = Buffer.from(`Bearer ${secret}`, "utf8");
  const have = Buffer.from(got, "utf8");
  return want.length === have.length && timingSafeEqual(want, have);
}

export async function GET(req: Request) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const out: Record<string, unknown> = {};
  const run = async (name: string, job: () => Promise<unknown>) => {
    try { out[name] = await job(); } catch (e) { out[name] = { error: e instanceof Error ? e.message : String(e) }; console.error(`cron ${name}:`, e); }
  };
  await run("payments", () => checkPendingPayments());
  await run("orderPayments", () => checkPendingOrderPayments());
  await run("events", () => deliverEvents());
  await run("cleanup", async () => {
    await db.execute(sql`delete from sessions where expires_at < now()`);
    await db.execute(sql`delete from email_tokens where expires_at < now() - interval '7 days'`);
    await db.execute(sql`delete from integration_nonces where created_at < now() - interval '1 day'`);
    await db.execute(sql`delete from sign_in_failures where created_at < now() - interval '1 day'`);
    await db.execute(sql`delete from invitations where accepted_at is null and expires_at < now() - interval '30 days'`);
    return "ok";
  });
  return NextResponse.json(out);
}
