"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { currencies, hasListings, productCategories } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { optKey, pricingSchema, type Pricing } from "@/lib/catalog/pricing";
import { templateById } from "@/lib/catalog/templates";
import { fieldErrors, values, type FormState } from "@/lib/forms";
import { gateWrite } from "@/lib/gate";
import { filesFrom, ImageError, saveImage } from "@/lib/media";
import { canManage } from "@/lib/team";

const uuid = z.string().uuid();
/** "1,500.50" -> 150050 cents; "" -> null; anything else -> NaN (an error). Zero is allowed (free option). */
const money = (v: FormDataEntryValue | null) => {
  const t = String(v ?? "").replace(/[, ]/g, "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 1e8 ? Math.round(n * 100) : NaN;
};
const int = (v: FormDataEntryValue | null) => { const t = String(v ?? "").trim(); return t ? Number(t) : null; };

async function seller(kinds: ("printer" | "supplier")[]) {
  const s = await requireSession();
  if (!kinds.includes(s.org.kind as "printer")) redirect("/workspace");
  if (!canManage(s)) return { s, error: "Only an owner or admin can change what you sell." };
  const blocked = gateWrite(s);
  return { s, error: blocked };
}

// ---- Printer services -----------------------------------------------------------------------------------------------
export async function saveService(_: FormState, form: FormData): Promise<FormState> {
  const { s, error } = await seller(["printer"]);
  const v = values(form, ["id", "template", "title", "description", "currency", "leadTimeDays", "minQty", "base", "customSqm", "designFee", "sampleFee"]);
  if (error) return { error, values: v };
  const t = templateById(v.template);
  if (!t) return { error: "Choose a service type." };
  const errors: Record<string, string> = {};
  const title = v.title.trim() || t.name;
  if (title.length > 120) errors.title = "Keep the name under 120 characters.";
  if (!(currencies as string[]).includes(v.currency)) errors.currency = "Choose a currency.";

  const base = money(v.base) ?? 0;
  if (Number.isNaN(base)) errors.base = "Enter an amount, or leave it empty.";
  const options: Pricing["options"] = {};
  let offeredInEveryGroup = true;
  for (const g of t.groups) {
    let any = false;
    for (const o of g.options) {
      const k = optKey(g.id, o.id);
      const m = money(form.get(`opt:${k}`));
      if (Number.isNaN(m)) errors[`opt:${k}`] = "Enter an amount or leave it empty.";
      options[k] = Number.isNaN(m) ? null : m;
      if (m != null && !Number.isNaN(m)) any = true;
    }
    const custom = g.customSize ? money(v.customSqm) : null;
    if (!any && custom == null) offeredInEveryGroup = false;
  }
  if (!offeredInEveryGroup) errors.base = "Set a price for at least one option in every group (leave the others empty to not offer them).";
  const customSqm = t.groups.some((g) => g.customSize) ? money(v.customSqm) : null;
  if (Number.isNaN(customSqm)) errors.customSqm = "Enter an amount, or leave it empty.";
  const tiers: Pricing["tiers"] = [];
  for (let i = 0; i < 4; i++) {
    const q = int(form.get(`tierQty${i}`)), pct = Number(String(form.get(`tierPct${i}`) ?? "").trim());
    if (q == null && !pct) continue;
    if (!q || !Number.isInteger(q) || q < 2 || !(pct > 0 && pct <= 90)) { errors.tiers = "Each discount needs a quantity of 2 or more and a percentage between 0 and 90."; continue; }
    tiers.push({ minQty: q, discountBps: Math.round(pct * 100) });
  }
  const minQty = int(v.minQty) ?? 1;
  const lead = int(v.leadTimeDays) ?? 3;
  if (!Number.isInteger(minQty) || minQty < 1) errors.minQty = "Enter 1 or more.";
  if (!Number.isInteger(lead) || lead < 0 || lead > 365) errors.leadTimeDays = "Enter a number of days.";
  const designFee = money(v.designFee), sampleFee = money(v.sampleFee);
  if (Number.isNaN(designFee)) errors.designFee = "Enter an amount, or leave it empty.";
  if (Number.isNaN(sampleFee)) errors.sampleFee = "Enter an amount, or leave it empty.";
  if (Object.keys(errors).length) return { errors, values: Object.fromEntries([...form.entries()].map(([k, x]) => [k, String(x)])) };

  const pricing = pricingSchema.parse({ base, options, customSqm: customSqm ?? null, tiers, minQty });
  let photoKey: string | undefined;
  const [photo] = filesFrom(form, "photo");
  if (photo) {
    try { photoKey = await saveImage(photo, "catalog"); } catch (e) { if (e instanceof ImageError) return { errors: { photo: e.message }, values: v }; throw e; }
  }
  const row = { template: t.id, title, description: v.description.trim().slice(0, 1500), currency: v.currency, pricing, leadTimeDays: lead,
    designFeeMinor: designFee, sampleFeeMinor: sampleFee, active: form.get("active") !== "0", updatedAt: new Date(), ...(photoKey ? { photoKey } : {}) };
  const id = uuid.safeParse(v.id);
  if (id.success) {
    const done = await db.update(schema.services).set(row).where(and(eq(schema.services.id, id.data), eq(schema.services.orgId, s.org.id))).returning({ id: schema.services.id });
    if (!done.length) return { error: "That service isn't yours." };
  } else {
    await db.insert(schema.services).values({ ...row, orgId: s.org.id });
  }
  revalidatePath("/", "layout");
  redirect("/workspace/services?saved=1");
}

export async function setServiceActive(form: FormData) {
  const { s, error } = await seller(["printer"]);
  const id = uuid.safeParse(form.get("id"));
  if (!error && id.success) await db.update(schema.services).set({ active: form.get("active") === "1", updatedAt: new Date() }).where(and(eq(schema.services.id, id.data), eq(schema.services.orgId, s.org.id)));
  revalidatePath("/", "layout");
  redirect("/workspace/services");
}

export async function deleteService(form: FormData) {
  const { s, error } = await seller(["printer"]);
  const id = uuid.safeParse(form.get("id"));
  // Orders keep their own snapshot of the service; their link is cleared.
  if (!error && id.success) await db.delete(schema.services).where(and(eq(schema.services.id, id.data), eq(schema.services.orgId, s.org.id)));
  revalidatePath("/", "layout");
  redirect("/workspace/services");
}

// ---- Store products (suppliers; printers can list too) --------------------------------------------------------------
const productSchema = z.object({
  title: z.string().trim().min(2, "Enter a name.").max(120),
  category: z.enum(productCategories as [string, ...string[]]),
  description: z.string().trim().min(5, "Describe it.").max(1500),
  unitLabel: z.string().trim().min(1, "Say what one unit is (e.g. ream, roll, kg, piece).").max(30),
  currency: z.enum(currencies as [string, ...string[]]),
});

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const v = values(form, ["id", "title", "category", "description", "unitLabel", "currency", "price", "stock", "minQty"]);
  if (!hasListings(s.org.kind)) return { error: "Only printing businesses and suppliers list products and services." };
  if (!canManage(s)) return { error: "Only an owner or admin can change what you sell.", values: v };
  const blocked = gateWrite(s);
  if (blocked) return { error: blocked, values: v };
  const p = productSchema.safeParse(v);
  const errors: Record<string, string> = p.success ? {} : fieldErrors(p.error);
  const price = money(v.price);
  if (Number.isNaN(price) || price === 0) errors.price = "Enter a price above zero, or leave it empty to list without a price.";
  const stock = int(v.stock), minQty = int(v.minQty) ?? 1;
  if (stock != null && (!Number.isInteger(stock) || stock < 0)) errors.stock = "Enter a whole number, or leave it empty if you don't track stock.";
  if (!Number.isInteger(minQty) || minQty < 1) errors.minQty = "Enter 1 or more.";
  if (Object.keys(errors).length || !p.success) return { errors, values: v };
  let photoKey: string | undefined;
  const [photo] = filesFrom(form, "photo");
  if (photo) {
    try { photoKey = await saveImage(photo, "catalog"); } catch (e) { if (e instanceof ImageError) return { errors: { photo: e.message }, values: v }; throw e; }
  }
  const row = { ...p.data, priceMinor: price, stock, minQty, active: form.get("active") !== "0", ...(photoKey ? { photoKey } : {}) };
  const id = uuid.safeParse(v.id);
  if (id.success) {
    const done = await db.update(schema.products).set(row).where(and(eq(schema.products.id, id.data), eq(schema.products.orgId, s.org.id))).returning({ id: schema.products.id });
    if (!done.length) return { error: "That listing isn't yours." };
  } else {
    await db.insert(schema.products).values({ ...row, orgId: s.org.id });
  }
  revalidatePath("/", "layout");
  redirect("/workspace/listings?saved=1");
}

export async function deleteProduct(form: FormData) {
  const s = await requireSession();
  const id = uuid.safeParse(form.get("id"));
  if (id.success && canManage(s)) await db.delete(schema.products).where(and(eq(schema.products.id, id.data), eq(schema.products.orgId, s.org.id)));
  revalidatePath("/", "layout");
  redirect("/workspace/listings");
}
