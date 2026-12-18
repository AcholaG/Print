// Fixed categories, so buyers can browse by what they need printed. Companies tick theirs on their profile
// (organizations.categories); free-text services stay as specialities. Slugs are stored: never rename one.
import type { OrgKind } from "./accounts";

export type Category = { slug: string; label: string; hint: string };

export const PRINT_CATEGORIES: Category[] = [
  { slug: "commercial", label: "Commercial printing", hint: "Brochures, flyers, reports, stationery" },
  { slug: "packaging", label: "Packaging", hint: "Cartons, boxes, bags, sleeves" },
  { slug: "books", label: "Books & publications", hint: "Books, magazines, catalogues" },
  { slug: "labels", label: "Labels & stickers", hint: "Product labels, stickers, tags" },
  { slug: "signage", label: "Signage & large format", hint: "Banners, billboards, vehicle branding" },
  { slug: "textiles", label: "Textile printing", hint: "T-shirts, uniforms, embroidery" },
  { slug: "promotional", label: "Promotional items", hint: "Branded merchandise and gifts" },
  { slug: "security", label: "Security printing", hint: "Exam papers, tickets, certificates" },
  { slug: "design", label: "Design & prepress", hint: "Artwork, proofs, plates" },
  { slug: "finishing", label: "Finishing & binding", hint: "Lamination, die-cutting, binding" },
  { slug: "stationery", label: "Business stationery", hint: "Business cards, letterheads, receipt books" },
  { slug: "photo", label: "Photo prints & framing", hint: "Photo prints, canvas, mounting, plans" },
  { slug: "services", label: "Branding & installation", hint: "Sticker pasting, vehicle branding, installation" },
];

export const SUPPLY_CATEGORIES: Category[] = [
  { slug: "paper", label: "Paper & boards", hint: "Paper, boards, vinyl and specialty substrates" },
  { slug: "packaging-materials", label: "Packaging materials", hint: "Corrugated board, films, adhesives" },
  { slug: "inks", label: "Inks & consumables", hint: "Inks, toners, plates, chemicals" },
  { slug: "machinery", label: "Machinery & parts", hint: "Presses, finishing equipment, spares" },
  { slug: "technical-services", label: "Technical services", hint: "Installation, maintenance, repairs" },
];

export const ALL_CATEGORIES = [...PRINT_CATEGORIES, ...SUPPLY_CATEGORIES];
export const categoryBySlug = (slug?: string | null) => ALL_CATEGORIES.find((c) => c.slug === slug);
/** The list a company chooses from: printers pick printing categories, suppliers pick supply categories. */
export const categoriesFor = (kind: OrgKind): Category[] => kind === "printer" ? PRINT_CATEGORIES : kind === "supplier" ? SUPPLY_CATEGORIES : [];
export const categoryLabels = (slugs: string[]) => slugs.map((s) => categoryBySlug(s)?.label).filter((l): l is string => !!l);
/** Categories whose name or description mentions the search text ("packaging", "banners", "books"). */
export function categoriesMatching(q: string) {
  const t = q.trim().toLowerCase();
  return t.length < 3 ? [] : ALL_CATEGORIES.filter((c) => `${c.label} ${c.hint}`.toLowerCase().includes(t)).map((c) => c.slug);
}
