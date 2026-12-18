import "server-only";
import { ACCOUNT, bidKindsFor, CAN_POST, canPublish, hasListings, type OrgKind } from "@/lib/accounts";
import type { Session } from "@/lib/auth";
import { TERMS_VERSION } from "@/lib/legal";
import { logoUrl } from "@/lib/media-url";
import type { ServiceRow } from "@/lib/catalog/data";
import { mediaUrl } from "@/lib/media-url";
import { parseOffer } from "@/lib/catalogue";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { amountDue, STATUS_LABEL, type Status } from "@/lib/orders/orders";
import type { schema } from "@/db";
import { OPPORTUNITY } from "@/lib/accounts";
import { z } from "zod";

// JSON shapes the app reads. Image and file links are paths on the server (prefix them with its address).

export const orgCard = (o: { id: string; name: string; slug: string; kind: OrgKind; location: string; logoKey?: string | null; verifiedAt?: Date | null }) =>
  ({ id: o.id, name: o.name, slug: o.slug, kind: o.kind, kindLabel: ACCOUNT[o.kind].label, location: o.location, logo: logoUrl(o.logoKey ?? null), verified: !!o.verifiedAt });

export function me(s: Session) {
  const kind = s.org.kind;
  return {
    user: { id: s.user.id, name: s.user.name, email: s.user.email, emailVerified: !!s.user.emailVerifiedAt, isAdmin: s.user.isAdmin },
    org: { ...orgCard(s.org), suspended: !!s.org.suspendedAt, portal: ACCOUNT[kind].portal },
    role: s.role,
    // What the app should offer this account. The server checks again on every request.
    can: { post: CAN_POST[kind], bidOn: bidKindsFor(kind), publishPosts: canPublish(kind), sell: hasListings(kind) },
    pending: {
      passwordChange: s.user.mustChangePassword,
      terms: s.user.termsVersion !== TERMS_VERSION ? { version: TERMS_VERSION, termsUrl: "/terms", privacyUrl: "/privacy" } : null,
    },
  };
}

// ---- Catalogue ------------------------------------------------------------------------------------------------------

export const serviceCard = (r: ServiceRow) => ({
  id: r.service.id, title: r.service.title, description: r.service.description, template: r.template.id, templateName: r.template.name,
  category: r.template.category, kind: r.template.kind, currency: r.service.currency, fromMinor: r.fromMinor, fromLabel: r.fromLabel,
  leadTimeDays: r.service.leadTimeDays, photo: mediaUrl(r.service.photoKey), active: r.service.active,
  seller: orgCard({ ...r.seller, kind: "printer" }),
});

/** Everything the app needs to build the order form: the template, the printer's prices and options, fees and delivery. */
export const serviceDetail = (r: ServiceRow, settings: { depositBps: number; deliveryOptions: unknown } | null) => ({
  ...serviceCard(r), template: r.template, pricing: r.pricing,
  designFeeMinor: r.service.designFeeMinor, sampleFeeMinor: r.service.sampleFeeMinor,
  depositBps: settings?.depositBps ?? 10000, deliveryOptions: parseDeliveryOptions(settings?.deliveryOptions),
});

type ProductRowLike = { product: typeof schema.products.$inferSelect; seller: { id?: string; name: string; slug: string; location: string; logoKey?: string | null; verifiedAt?: Date | null } };
export const productCard = (r: ProductRowLike) => ({
  id: r.product.id, title: r.product.title, category: r.product.category, description: r.product.description,
  currency: r.product.currency, priceMinor: r.product.priceMinor, unitLabel: r.product.unitLabel, minQty: r.product.minQty, stock: r.product.stock,
  photo: mediaUrl(r.product.photoKey), offer: parseOffer(r.product.offer), active: r.product.active,
  seller: { id: r.product.orgId, name: r.seller.name, slug: r.seller.slug, location: r.seller.location, logo: mediaUrl(r.seller.logoKey ?? null), verified: !!r.seller.verifiedAt },
});

// ---- Orders ---------------------------------------------------------------------------------------------------------
export const orderSummary = (o: typeof schema.orders.$inferSelect, other?: { name: string; slug: string }) => ({
  id: o.id, number: o.number, kind: o.kind, title: o.title, status: o.status, statusLabel: STATUS_LABEL[o.status as Status],
  currency: o.currency, totalMinor: o.totalMinor, paidMinor: o.paidMinor, quantity: o.quantity, proofCopy: o.proofCopy,
  createdAt: o.createdAt, updatedAt: o.updatedAt, ...(other ? { other } : {}),
});
export { amountDue };

// ---- Opportunities --------------------------------------------------------------------------------------------------
export const opportunityCard = (o: typeof schema.opportunities.$inferSelect, owner?: { id?: string; name: string; slug: string; kind?: OrgKind }) => ({
  id: o.id, kind: o.kind, kindLabel: OPPORTUNITY[o.kind].label, tenderAudience: o.kind === "tender" ? o.tenderAudience : null,
  title: o.title, specifications: o.specifications, quantity: o.quantity, location: o.location, currency: o.currency, budgetMinor: o.budgetMinor,
  closesOn: o.closesOn, status: o.status, visibility: o.visibility, createdAt: o.createdAt, completedAt: o.completedAt,
  ...(owner ? { owner: { id: owner.id, name: owner.name, slug: owner.slug, kind: owner.kind } } : {}),
});
export const bidOut = (b: typeof schema.bids.$inferSelect) => ({
  id: b.id, amountMinor: b.amountMinor, regularAmountMinor: b.regularAmountMinor, currency: b.currency, leadTimeDays: b.leadTimeDays,
  details: b.details, status: b.status, createdAt: b.createdAt, updatedAt: b.updatedAt,
});

export const deliveryInput = {
  delivery: z.enum(["collect", "deliver"]).default("collect"),
  deliveryOptionId: z.string().max(16).optional(),
  address: z.string().max(500).default(""),
  notes: z.string().max(2000).default(""),
};
export const deliveryFrom = (b: { delivery: "collect" | "deliver"; deliveryOptionId?: string; address: string; notes: string }) =>
  ({ delivery: b.delivery, optionId: b.deliveryOptionId, address: b.delivery === "deliver" ? b.address.trim() : "", notes: b.notes.trim() });
