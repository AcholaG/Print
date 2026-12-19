// Supplier price tiers: retail and wholesale prices per selling unit, by size and grade, each from a minimum quantity.
// Shared by the browser and the server. The order price is always the matching tier for the variant and quantity.
import { z } from "zod";

export const tierSchema = z.object({
  channel: z.enum(["retail", "wholesale"]),
  size: z.string().trim().max(80),
  grade: z.string().trim().max(80),
  minQuantity: z.number().int().min(1).max(1_000_000_000),
  unitPriceMinor: z.number().int().positive().max(1e12),
});
export type PriceTier = z.infer<typeof tierSchema>;
/** Rows one product may have (the form adds them one at a time). */
export const MAX_TIERS = 100;
export const offerSchema = z.object({ tiers: z.array(tierSchema).max(MAX_TIERS) });
export type ProductOffer = z.infer<typeof offerSchema>;

export const variantKey = (t: { size: string; grade: string }) => `${t.size}|${t.grade}`;
export const variantLabel = (t: { size: string; grade: string }) => [t.size, t.grade].filter(Boolean).join(" · ") || "Standard";

/** The distinct size/grade variants a supplier prices, in order. */
export function variantsOf(offer: ProductOffer | null) {
  const seen = new Map<string, { size: string; grade: string }>();
  for (const t of offer?.tiers ?? []) if (!seen.has(variantKey(t))) seen.set(variantKey(t), { size: t.size, grade: t.grade });
  return [...seen.entries()].map(([key, v]) => ({ key, ...v, label: variantLabel(v) }));
}

/** The tier that applies: for this variant, the highest minimum quantity reached. Null if the quantity is too small. */
export function tierFor(offer: ProductOffer | null, variant: string, quantity: number) {
  const list = (offer?.tiers ?? []).filter((t) => variantKey(t) === variant && quantity >= t.minQuantity);
  return list.sort((a, b) => b.minQuantity - a.minQuantity)[0] ?? null;
}

/** The smallest quantity any tier of this variant accepts. */
export const minQuantityOf = (offer: ProductOffer | null, variant: string) =>
  Math.min(...(offer?.tiers ?? []).filter((t) => variantKey(t) === variant).map((t) => t.minQuantity), Infinity);

export function parseOffer(value: unknown): ProductOffer | null {
  const p = offerSchema.safeParse(value);
  return p.success && p.data.tiers.length ? p.data : null;
}
