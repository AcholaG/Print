// The price of a configured printing product. Pure and shared: the order form shows it live, and the server recomputes
// it from the stored prices when an order is placed (the browser's figure is never trusted).
// Money is integer minor units (cents). Dimensions are in the template's unit (decimals allowed).
//
// How each kind is priced (per piece = per copy for books):
//   options, apparel: price of the chosen variant combination + add-ons (+ size surcharge for apparel), per piece
//   area:  variant rate per m² (or ft²) × width × height + add-ons, per piece
//   book:  base + (size per-page price + paper per-page price) × pages, black & white or colour, + add-ons, per copy
//   box:   variant rate per m² of the flat sheet (2·(L+W) + glue flap) × (H + 2·W + 2·tuck flap) + add-ons, per box
// Then: a fixed print run's price if the printer set runs (quantity must be one of them), otherwise per piece × quantity
// less the highest quantity discount reached. Quantity must respect the printer's minimum, maximum and step.
import { z } from "zod";
import type { GroupDef, Template } from "./templates";

const money = z.number().int().min(0).max(1e10);
const pagePrice = z.object({ bw: money.nullable(), colour: money.nullable() });

/** A printer's prices for one template. Missing or null = not offered. */
export const pricingSchema = z.object({
  /** Price per piece (options/apparel) or per m²/ft² (area, box) for each combination of variant options. */
  variants: z.record(z.string(), money.nullable()).default({}),
  /** Surcharge per piece for add-on options and apparel sizes ("group:option"). */
  addons: z.record(z.string(), money.nullable()).default({}),
  /** Free choices offered ("group:option" -> true). */
  choices: z.record(z.string(), z.boolean()).default({}),
  /** Book: per-page prices for page options ("group:option"). */
  pages: z.record(z.string(), pagePrice).default({}),
  /** Added to every piece/copy. */
  base: money.default(0),
  /** Fixed print runs: total price of each run per variant combination. */
  runs: z.array(z.object({ qty: z.number().int().min(1).max(1e7), prices: z.record(z.string(), money.nullable()) })).max(20).default([]),
  tiers: z.array(z.object({ minQty: z.number().int().min(2).max(1e7), discountBps: z.number().int().min(1).max(9000) })).max(5).default([]),
  minQty: z.number().int().min(1).max(1e7).default(1),
  maxQty: z.number().int().min(1).max(1e7).nullable().default(null),
  qtyStep: z.number().int().min(1).max(1e5).default(1),
});
export type Pricing = z.infer<typeof pricingSchema>;

/** What the client chose. */
export const selectionSchema = z.object({
  choices: z.record(z.string(), z.string()),
  split: z.record(z.string(), z.number().int().min(0).max(1e6)).optional(),
  quantity: z.number().int().min(0).max(1e7),
  dims: z.object({ w: z.number().positive().max(1e5), h: z.number().positive().max(1e5), d: z.number().positive().max(1e5).optional() }).nullable().optional(),
  pages: z.number().int().min(1).max(10000).nullable().optional(),
  colour: z.enum(["bw", "colour", "mixed"]).nullable().optional(),
  /** book, mixed: how many of the pages are in colour (the rest black & white). */
  colourPages: z.number().int().min(0).max(10000).nullable().optional(),
});
export type Selection = z.infer<typeof selectionSchema>;

export const optKey = (groupId: string, optionId: string) => `${groupId}:${optionId}`;
export const variantGroups = (t: Template) => t.groups.filter((g) => g.role === "variant");

/** Every combination of variant options, as keys "size=a4|sides=double" with labels. One "" combination if none. */
export function combos(t: Template): { key: string; label: string; parts: Record<string, string> }[] {
  let out = [{ key: "", label: "", parts: {} as Record<string, string> }];
  for (const g of variantGroups(t)) {
    out = out.flatMap((c) => g.options.map((o) => ({ key: c.key ? `${c.key}|${g.id}=${o.id}` : `${g.id}=${o.id}`, label: c.label ? `${c.label} · ${o.label}` : o.label, parts: { ...c.parts, [g.id]: o.id } })));
  }
  return out;
}
export const comboKey = (t: Template, choices: Record<string, string>) => variantGroups(t).map((g) => `${g.id}=${choices[g.id]}`).join("|");

/** Options a printer offers in a group (any role). */
export function offered(t: Template, p: Pricing, g: GroupDef) {
  if (g.role === "variant") {
    const priced = combos(t).filter((c) => p.variants[c.key] != null || p.runs.some((r) => r.prices[c.key] != null));
    return g.options.filter((o) => priced.some((c) => c.parts[g.id] === o.id));
  }
  if (g.role === "choice") return g.options.filter((o) => p.choices[optKey(g.id, o.id)]);
  if (g.role === "page") return g.options.filter((o) => { const x = p.pages[optKey(g.id, o.id)]; return x && (x.bw != null || x.colour != null); });
  return g.options.filter((o) => p.addons[optKey(g.id, o.id)] != null);
}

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

const AREA_TO_PRICE_UNIT: Record<string, number> = { m: 1, cm: 0.0001, ft: 1, in: 1 / 144 }; // m→m², cm→m², ft→ft², in→ft²
const fmt = (n: number) => Number(n.toFixed(2)).toLocaleString("en");

/** Fixed runs this printer prices for a combination, sorted. */
export function runsFor(p: Pricing, key: string) {
  return p.runs.filter((r) => r.prices[key] != null).map((r) => ({ qty: r.qty, totalMinor: r.prices[key]! })).sort((a, b) => a.qty - b.qty);
}

/** Price a selection. Throws PriceError with a message for the client when the selection isn't valid. */
export function priceOf(t: Template, p: Pricing, sel: Selection): Quote {
  const summary: string[] = [];
  let extras = p.base; // per piece
  let areaExtra = 0; // area: per m²/ft², added to the variant rate
  for (const g of t.groups) {
    if (g.role === "sizes") continue;
    const avail = offered(t, p, g);
    if (!avail.length) { if (g.role === "variant") throw new PriceError(`${g.label} isn't set up yet.`); continue; }
    const o = avail.find((x) => x.id === sel.choices[g.id]);
    if (!o) {
      const wanted = g.options.find((x) => x.id === sel.choices[g.id]);
      throw new PriceError(wanted ? `${g.label}: ${wanted.label} isn’t offered.` : `Choose ${g.label.toLowerCase()}.`);
    }
    summary.push(`${g.label}: ${o.label}`);
    if (g.role === "addon") extras += p.addons[optKey(g.id, o.id)] ?? 0;
    if (g.role === "areaAddon") areaExtra += p.addons[optKey(g.id, o.id)] ?? 0;
  }
  const key = comboKey(t, sel.choices);
  const runs = runsFor(p, key);
  const rate = p.variants[key];
  if (rate == null && !runs.length && t.kind !== "book") throw new PriceError("That combination isn’t offered.");

  // One piece's price from the variant rate and the product's measure.
  let piece = 0;
  if (t.kind === "options" || t.kind === "apparel") piece = rate ?? 0;
  else if (t.kind === "area") {
    const a = t.area!, d = sel.dims;
    if (!d) throw new PriceError(`Enter the width and height in ${a.unit}.`);
    if (d.w < a.minW || d.w > a.maxW || d.h < a.minH || d.h > a.maxH) throw new PriceError(`Width must be ${a.minW}–${a.maxW} ${a.unit} and height ${a.minH}–${a.maxH} ${a.unit}.`);
    piece = Math.round(((rate ?? 0) + areaExtra) * d.w * d.h * AREA_TO_PRICE_UNIT[a.unit]);
    summary.push(`Size: ${fmt(d.w)} × ${fmt(d.h)} ${a.unit}`);
  } else if (t.kind === "box") {
    const b = t.box!, d = sel.dims;
    if (!d?.d) throw new PriceError("Enter the box length, width and height in cm.");
    const sheetW = 2 * (d.w + d.d) + b.glueFlapCm, sheetH = d.h + 2 * d.d + 2 * b.tuckFlapCm; // w = length, d = width
    if (Math.max(sheetW, sheetH) > Math.max(b.maxSheetW, b.maxSheetH) || Math.min(sheetW, sheetH) > Math.min(b.maxSheetW, b.maxSheetH)) throw new PriceError("That box is too big to print in one piece. Ask the printer for a quote.");
    piece = Math.round(((rate ?? 0) * sheetW * sheetH) / 10000);
    summary.push(`Box: ${fmt(d.w)} × ${fmt(d.d)} × ${fmt(d.h)} cm (L × W × H)`);
  } else if (t.kind === "book") {
    const bk = t.book!, n = sel.pages ?? 0, mode = sel.colour ?? "bw";
    if (n < bk.minPages || n > bk.maxPages || (bk.pageStep > 1 && n % bk.pageStep)) throw new PriceError(`Pages must be ${bk.minPages}–${bk.maxPages}${bk.pageStep > 1 ? `, in steps of ${bk.pageStep}` : ""}.`);
    // Mixed: some pages in colour, the rest black & white, each at its own per-page price.
    const nc = mode === "colour" ? n : mode === "mixed" ? sel.colourPages ?? 0 : 0;
    if (mode === "mixed" && (nc < 1 || nc >= n)) throw new PriceError("Enter how many pages are in colour (fewer than the total).");
    for (const g of t.groups.filter((x) => x.role === "page")) {
      const x = p.pages[optKey(g.id, sel.choices[g.id])];
      if (nc && x?.colour == null) throw new PriceError(`Colour isn’t offered for that ${g.label.toLowerCase()}.`);
      if (n - nc && x?.bw == null) throw new PriceError(`Black & white isn’t offered for that ${g.label.toLowerCase()}.`);
      piece += (x?.colour ?? 0) * nc + (x?.bw ?? 0) * (n - nc);
    }
    summary.push(`Pages: ${n} (${mode === "colour" ? "colour" : mode === "mixed" ? `${nc} colour, ${n - nc} black & white` : "black & white"})`);
  }

  // Lines: per size for apparel, otherwise one.
  const lines: Quote["lines"] = [];
  const sz = t.groups.find((g) => g.role === "sizes");
  if (sz) {
    for (const o of offered(t, p, sz)) {
      const n = sel.split?.[o.id] ?? 0;
      if (!n) continue;
      const unitMinor = piece + extras + (p.addons[optKey(sz.id, o.id)] ?? 0);
      lines.push({ label: o.label, pieces: n, unitMinor, totalMinor: unitMinor * n });
    }
    if (!lines.length) throw new PriceError("Enter how many you need in at least one size.");
    summary.push(`Sizes: ${lines.map((l) => `${l.label} × ${l.pieces}`).join(", ")}`);
  } else {
    if (!sel.quantity) throw new PriceError("Enter how many you need.");
    lines.push({ label: "Each", pieces: sel.quantity, unitMinor: piece + extras, totalMinor: (piece + extras) * sel.quantity });
  }
  const pieces = lines.reduce((a, l) => a + l.pieces, 0);
  if (pieces < p.minQty) throw new PriceError(`The minimum order is ${p.minQty.toLocaleString("en")}.`);
  if (p.maxQty && pieces > p.maxQty) throw new PriceError(`The maximum order is ${p.maxQty.toLocaleString("en")}. Ask the printer for a quote.`);
  if (p.qtyStep > 1 && pieces % p.qtyStep) throw new PriceError(`Order in multiples of ${p.qtyStep}.`);
  summary.push(`Quantity: ${pieces.toLocaleString("en")}`);

  // A fixed print run replaces the per-piece price for the variant part.
  if (runs.length && !sz) {
    const run = runs.find((r) => r.qty === pieces);
    if (!run) throw new PriceError(`Choose one of these quantities: ${runs.map((r) => r.qty.toLocaleString("en")).join(", ")}.`);
    const total = run.totalMinor + extras * pieces;
    return { pieces, lines: [{ label: `Run of ${pieces.toLocaleString("en")}`, pieces, unitMinor: Math.round(total / pieces), totalMinor: total }], subtotalMinor: total, discountBps: 0, discountMinor: 0, totalMinor: total, summary };
  }
  const subtotalMinor = lines.reduce((a, l) => a + l.totalMinor, 0);
  const tier = [...p.tiers].sort((a, b) => b.minQty - a.minQty).find((x) => pieces >= x.minQty);
  const discountBps = tier?.discountBps ?? 0;
  const discountMinor = Math.round((subtotalMinor * discountBps) / 10000);
  return { pieces, lines, subtotalMinor, discountBps, discountMinor, totalMinor: subtotalMinor - discountMinor, summary };
}

/** The lowest price shown on cards ("From KES …"), in the template's price unit; null if nothing is priced. */
export function fromPrice(t: Template, p: Pricing): number | null {
  const minOf = (xs: (number | null | undefined)[]) => { const v = xs.filter((x): x is number => x != null); return v.length ? Math.min(...v) : null; };
  const addonMin = t.groups.filter((g) => g.role === "addon" || g.role === "sizes").reduce((a, g) => a + (minOf(g.options.map((o) => p.addons[optKey(g.id, o.id)])) ?? 0), 0);
  if (t.kind === "book") {
    const n = t.book!.minPages;
    let per = 0;
    for (const g of t.groups.filter((x) => x.role === "page")) {
      const m = minOf(g.options.flatMap((o) => { const x = p.pages[optKey(g.id, o.id)]; return x ? [x.bw, x.colour] : []; }));
      if (m == null) return null;
      per += m;
    }
    return p.base + per * n + addonMin;
  }
  const rates = minOf(combos(t).map((c) => p.variants[c.key]));
  const runRates = minOf(p.runs.flatMap((r) => Object.values(r.prices).map((v) => (v == null ? null : Math.round(v / r.qty)))));
  const v = minOf([rates, runRates]);
  if (v == null) return null;
  return t.kind === "area" || t.kind === "box" ? v : v + p.base + addonMin;
}

/** "per piece", "per m²", "per copy of 8 pages", "per m² of board". */
export function fromLabel(t: Template) {
  if (t.kind === "area") return t.area!.unit === "ft" || t.area!.unit === "in" ? "per ft²" : "per m²";
  if (t.kind === "box") return "per m² of board";
  if (t.kind === "book") return `per copy of ${t.book!.minPages} pages`;
  return "per piece";
}
