import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrgKind } from "@/lib/accounts";
import { today } from "@/lib/format";

/**
 * Paid plans are extras, never limits on the core: every account can post, bid and quote without paying.
 * Plans add Discover placement (a labelled "Featured" strip, never the organic rankings), more photos per post,
 * more team members and enquiry stats.
 *
 * Prices are PROPOSED and editable by an admin at /admin/plans (stored in the settings table, KES per month).
 */
export type PlanId = "free" | "starter" | "business" | "supplier" | "enterprise";
export type Plan = { id: PlanId; name: string; for: OrgKind[]; photosPerPost: number; teamSeats: number; featured: boolean; stats: boolean };

export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Free", for: ["printer", "supplier", "corporate", "individual"], photosPerPost: 4, teamSeats: 3, featured: false, stats: false },
  starter: { id: "starter", name: "Starter", for: ["printer"], photosPerPost: 8, teamSeats: 5, featured: false, stats: true },
  business: { id: "business", name: "Business", for: ["printer"], photosPerPost: 12, teamSeats: 15, featured: true, stats: true },
  supplier: { id: "supplier", name: "Supplier Pro", for: ["supplier"], photosPerPost: 12, teamSeats: 15, featured: true, stats: true },
  enterprise: { id: "enterprise", name: "Enterprise", for: ["printer", "supplier"], photosPerPost: 12, teamSeats: 50, featured: true, stats: true },
};
export const PAID: PlanId[] = ["starter", "business", "supplier", "enterprise"];

/** Proposed monthly prices in KES (whole shillings), from the business plan. Admins can change them. */
export const PROPOSED_PRICES: Record<Exclude<PlanId, "free">, number> = { starter: 1500, business: 4500, supplier: 5000, enterprise: 10000 };

export async function planPrices(): Promise<Record<Exclude<PlanId, "free">, number>> {
  const [row] = await db.select({ value: schema.settings.value }).from(schema.settings).where(eq(schema.settings.key, "plan_prices")).limit(1);
  const stored = (row?.value ?? {}) as Partial<Record<string, number>>;
  const out = { ...PROPOSED_PRICES };
  for (const k of Object.keys(out) as (keyof typeof out)[]) if (Number.isInteger(stored[k]) && stored[k]! > 0) out[k] = stored[k]!;
  return out;
}

/** The plan in force today: a paid plan only while plan_until hasn't passed. */
export function currentPlan(org: { plan: string | null; planUntil: string | null }): Plan {
  if (org.plan && org.plan in PLANS && org.planUntil && org.planUntil >= today()) return PLANS[org.plan as PlanId];
  return PLANS.free;
}
