// The price of a configured printing service. Pure and shared: the order form shows it live, and the server
// recomputes it from the stored pricing when an order is placed (the browser's figure is never trusted).
// Money is integer minor units (cents); lengths are whole centimetres.
import { z } from "zod";
import type { Template } from "./templates";

/** A printer's prices for one template. Option prices are per unit (piece, metre or m²); null = not offered. */
export const pricingSchema = z.object({
  base: z.number().int().min(0).max(1e10),
  options: z.record(z.string(), z.number().int().min(0).max(1e10).nullable()),
  customSqm: z.number().int().min(0).max(1e10).nullable().optional(),
  tiers: z.array(z.object({ minQty: z.number().int().min(2).max(1e7), discountBps: z.number().int().min(1).max(9000) })).max(5),
  minQty: z.number().int().min(1).max(1e7),
});
export type Pricing = z.infer<typeof pricingSchema>;

/** What the client chose. */
export const selectionSchema = z.object({
  choices: z.record(z.string(), z.string()),
  customCm: z.object({ width: z.number().int().min(1).max(10000), height: z.number().int().min(1).max(10000) }).nullable().optional(),
  split: z.record(z.string(), z.number().int().min(0).max(1e6)).optional(),
  quantity: z.number().int().min(0).max(1e7),
  lengthCm: z.number().int().min(1).max(100000).nullable().optional(),
  sqmCm: z.object({ width: z.number().int().min(1).max(10000), height: z.number().int().min(1).max(10000) }).nullable().optional(),
});
export type Selection = z.infer<typeof selectionSchema>;

export const optKey = (groupId: string, optionId: string) => `${groupId}:${optionId}`;
export const CUSTOM = "custom";

export type Quote = {
  pieces: number;
  lines: { label: string; pieces: number; unitMinor: number; totalMinor: number }[];
  subtotalMinor: number;
  discountBps: number;
  discountMinor: number;
  totalMinor: number;
  /** Human-readable summary of the choices, stored on the order. */
  summary: string[];
};

export class PriceError extends Error {}

/** Which options a printer offers in a group (an option with a price set). */
export function offered(t: Template, p: Pricing, groupId: string) {
  const g = t.groups.find((x) => x.id === groupId);
  return (g?.options ?? []).filter((o) => p.options[optKey(groupId, o.id)] != null);
}

/** The lowest possible price for one unit, for "from KES …" labels. */
export function fromPrice(t: Template, p: Pricing) {
  let min = p.base;
  for (const g of t.groups) {
    const prices = g.options.map((o) => p.options[optKey(g.id, o.id)]).filter((x): x is number => x != null);
    if (g.kind === "choice" || g.kind === "split") min += prices.length ? Math.min(...prices) : 0;
  }
  return min;
}

/** Price a selection. Throws PriceError with a message for the client when the selection isn't valid. */
export function priceOf(t: Template, p: Pricing, sel: Selection): Quote {
  const summary: string[] = [];
  let perUnit = p.base; // per piece, metre or m², before size/area
  let customPiece = 0; // custom size surcharge per piece (unit piece)
  const split = t.groups.find((g) => g.kind === "split");
  for (const g of t.groups) {
    if (g.kind !== "choice") continue;
    const choice = sel.choices[g.id];
    if (!choice) throw new PriceError(`Choose ${g.label.toLowerCase()}.`);
    if (choice === CUSTOM) {
      if (!g.customSize || p.customSqm == null) throw new PriceError(`Custom ${g.label.toLowerCase()} isn't offered.`);
      const c = sel.customCm;
      if (!c) throw new PriceError("Enter the custom width and height in centimetres.");
      customPiece = Math.round((p.customSqm * c.width * c.height) / 10000);
      summary.push(`${g.label}: custom ${c.width} × ${c.height} cm`);
      continue;
    }
    const opt = g.options.find((o) => o.id === choice);
    const price = opt ? p.options[optKey(g.id, opt.id)] : null;
    if (!opt || price == null) throw new PriceError(`That ${g.label.toLowerCase()} isn't offered.`);
    perUnit += price;
    summary.push(`${g.label}: ${opt.label}`);
  }

  // Size of one piece in units (1 for pieces; metres of length; square metres of area), as a factor.
  let measure = 1;
  if (t.unit === "metre") {
    if (!sel.lengthCm) throw new PriceError("Enter the length of each piece in metres.");
    measure = sel.lengthCm / 100;
    summary.push(`Length: ${(sel.lengthCm / 100).toLocaleString("en")} m each`);
  } else if (t.unit === "sqm") {
    if (!sel.sqmCm) throw new PriceError("Enter the width and height of each piece.");
    measure = (sel.sqmCm.width * sel.sqmCm.height) / 10000;
    summary.push(`Size: ${sel.sqmCm.width} × ${sel.sqmCm.height} cm each`);
  }
  const pieceOf = (extraPerUnit: number) => Math.round((perUnit + extraPerUnit) * measure) + customPiece;

  const lines: Quote["lines"] = [];
  if (split) {
    for (const o of split.options) {
      const n = sel.split?.[o.id] ?? 0;
      if (!n) continue;
      const price = p.options[optKey(split.id, o.id)];
      if (price == null) throw new PriceError(`${split.label} ${o.label} isn't offered.`);
      const unitMinor = pieceOf(price);
      lines.push({ label: `${split.label} ${o.label}`, pieces: n, unitMinor, totalMinor: unitMinor * n });
    }
    if (!lines.length) throw new PriceError(`Enter how many you need for at least one ${split.label.toLowerCase().replace(/s$/, "")}.`);
    summary.push(`${split.label}: ${lines.map((l) => `${l.label.replace(`${split.label} `, "")} × ${l.pieces}`).join(", ")}`);
  } else {
    if (!sel.quantity) throw new PriceError("Enter how many you need.");
    const unitMinor = pieceOf(0);
    lines.push({ label: "Each", pieces: sel.quantity, unitMinor, totalMinor: unitMinor * sel.quantity });
  }
  const pieces = lines.reduce((a, l) => a + l.pieces, 0);
  if (pieces < p.minQty) throw new PriceError(`The minimum order is ${p.minQty.toLocaleString("en")}.`);
  const subtotalMinor = lines.reduce((a, l) => a + l.totalMinor, 0);
  const tier = [...p.tiers].sort((a, b) => b.minQty - a.minQty).find((x) => pieces >= x.minQty);
  const discountBps = tier?.discountBps ?? 0;
  const discountMinor = Math.round((subtotalMinor * discountBps) / 10000);
  summary.push(`Quantity: ${pieces.toLocaleString("en")}`);
  return { pieces, lines, subtotalMinor, discountBps, discountMinor, totalMinor: subtotalMinor - discountMinor, summary };
}
