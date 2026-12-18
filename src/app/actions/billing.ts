"use server";
import { COMMISSION_KEY } from "@/lib/orders/orders";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailOk, requireAdmin, requireSession } from "@/lib/auth";
import { BillingError, startPlanPayment } from "@/lib/billing/paystack";
import type { FormState } from "@/lib/forms";
import { PAID, PROPOSED_PRICES, type PlanId } from "@/lib/plans";

export async function buyPlan(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.role === "member") return { error: "Only an owner or admin can change the plan." };
  if (!emailOk(s)) return { error: "Confirm your email address first." };
  const plan = String(form.get("plan") ?? "") as PlanId;
  const months = Number(form.get("months"));
  let url: string;
  try { url = await startPlanPayment(s, plan, months); } catch (e) {
    if (e instanceof BillingError) return { error: e.message };
    throw e;
  }
  redirect(url);
}

const priceSchema = z.object(Object.fromEntries(Object.keys(PROPOSED_PRICES).map((k) => [k, z.coerce.number().int().min(1).max(10_000_000)])));

export async function savePlanPrices(form: FormData) {
  const s = await requireAdmin();
  const value = priceSchema.parse(Object.fromEntries(Object.keys(PROPOSED_PRICES).map((k) => [k, form.get(k)])));
  await db.insert(schema.settings).values({ key: "plan_prices", value, updatedBy: s.user.id })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedBy: s.user.id, updatedAt: new Date() } });
  revalidatePath("/admin/plans");
  revalidatePath("/workspace/plan");
}

/** Complimentary or corrected plan (no payment), e.g. for launch partners. Clearing the plan sets it back to Free. */
export async function grantPlan(form: FormData) {
  await requireAdmin();
  const orgId = z.string().uuid().parse(form.get("orgId"));
  const plan = String(form.get("plan") ?? "");
  const until = String(form.get("until") ?? "");
  if (plan === "free") {
    await db.update(schema.organizations).set({ plan: null, planUntil: null, updatedAt: new Date() }).where(eq(schema.organizations.id, orgId));
  } else {
    z.enum(PAID as [PlanId, ...PlanId[]]).parse(plan);
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(until);
    await db.update(schema.organizations).set({ plan, planUntil: until, updatedAt: sql`now()` }).where(eq(schema.organizations.id, orgId));
  }
  revalidatePath("/admin/plans");
}

/** Printopia's commission on orders, in percent (0–30, up to two decimals). Applies to orders placed afterwards. */
export async function saveCommission(form: FormData) {
  const s = await requireAdmin();
  const pct = Number(String(form.get("commission") ?? "").trim());
  if (!Number.isFinite(pct) || pct < 0 || pct > 30) return;
  const value = Math.round(pct * 100);
  await db.insert(schema.settings).values({ key: COMMISSION_KEY, value, updatedBy: s.user.id })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedBy: s.user.id, updatedAt: new Date() } });
  revalidatePath("/admin/plans");
}
