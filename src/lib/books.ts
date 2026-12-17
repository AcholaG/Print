// The bookshelf (KDP-style) for books, magazines, catalogues, brochures and other page-based prints.
// A publication's spec is a page-based ("book") template selection without the quantity, so every printer that offers
// the template can price it with the same engine. Shared by the browser and the server.
import { z } from "zod";
import type { Pricing, Selection } from "@/lib/catalog/pricing";
import { TEMPLATES, templateById, type Template } from "@/lib/catalog/templates";

export const BOOK_TEMPLATES = TEMPLATES.filter((t) => t.kind === "book");
export const bookTemplate = (id: string) => { const t = templateById(id); return t?.kind === "book" ? t : null; };

export const pubSpecSchema = z.object({
  choices: z.record(z.string(), z.string()),
  pages: z.number().int().min(1).max(10000),
  colour: z.enum(["bw", "colour", "mixed"]),
  colourPages: z.number().int().min(0).max(10000).nullable(),
});
export type PubSpec = z.infer<typeof pubSpecSchema>;

/** Check a spec against the template: page count rules, and every option one the template has. */
export function specProblem(t: Template, spec: PubSpec): string | null {
  const b = t.book!;
  if (spec.pages < b.minPages || spec.pages > b.maxPages) return `${t.name}: pages must be ${b.minPages}–${b.maxPages}.`;
  if (b.pageStep > 1 && spec.pages % b.pageStep) return `Pages must be in steps of ${b.pageStep}.`;
  if (spec.colour === "mixed" && (!spec.colourPages || spec.colourPages >= spec.pages)) return "Enter how many pages are in colour (fewer than the total).";
  for (const g of t.groups) {
    const v = spec.choices[g.id];
    if (g.role === "sizes") continue;
    if (!v) { if (g.role === "choice") continue; return `Choose ${g.label.toLowerCase()}.`; }
    if (!g.options.some((o) => o.id === v)) return `Choose ${g.label.toLowerCase()}.`;
  }
  return null;
}

export const selectionFor = (spec: PubSpec, quantity: number): Selection =>
  ({ choices: spec.choices, quantity, pages: spec.pages, colour: spec.colour, colourPages: spec.colour === "mixed" ? spec.colourPages : null });

/** A proof copy: one copy at the per-copy price (no minimum, runs or quantity discounts). */
export const proofPricing = (p: Pricing): Pricing => ({ ...p, minQty: 1, maxQty: null, qtyStep: 1, runs: [], tiers: [] });

/** ISBN-10 or ISBN-13 with a valid check digit; returns the normalised form or null. */
export function normaliseIsbn(input: string): string | null {
  const v = input.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{13}$/.test(v)) {
    const sum = [...v].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0);
    return sum % 10 === 0 ? v : null;
  }
  if (/^\d{9}[\dX]$/.test(v)) {
    const sum = [...v].reduce((a, c, i) => a + (c === "X" ? 10 : Number(c)) * (10 - i), 0);
    return sum % 11 === 0 ? v : null;
  }
  return null;
}

/** Spec lines for display: "Size: A5 size", "Pages: 120 (black & white)". */
export function specLines(t: Template, spec: PubSpec) {
  const lines = t.groups.filter((g) => spec.choices[g.id]).map((g) => `${g.label}: ${g.options.find((o) => o.id === spec.choices[g.id])?.label ?? "—"}`);
  lines.push(`Pages: ${spec.pages} (${spec.colour === "colour" ? "colour" : spec.colour === "mixed" ? `${spec.colourPages} colour, ${spec.pages - (spec.colourPages ?? 0)} black & white` : "black & white"})`);
  return lines;
}
