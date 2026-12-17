import "server-only";
import { proofPricing } from "@/lib/books";
import { parseDeliveryOptions } from "./delivery";
import { minQuantityOf, parseOffer, tierFor, variantsOf } from "@/lib/catalogue";
import { randomUUID } from "node:crypto";
import { desc, eq, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Session } from "@/lib/auth";
import { productById, serviceById } from "@/lib/catalog/data";
import { priceOf, PriceError, type Selection } from "@/lib/catalog/pricing";
import { storeOrderFile } from "./files";

/*
 * Orders: a buyer organization buys a printer's configured service ("print") or a supplier's product ("supply").
 * Prices are recomputed here from the stored prices; the browser's figure is never used. Every status change is one
 * conditional UPDATE (so a double click or two people acting at once can't skip or repeat a step) that also writes
 * the timeline event in the same statement.
 *
 *   print:  awaiting_payment -> in_progress -> [awaiting_approval <-> in_progress] -> in_production -> ready -> dispatched -> completed
 *   supply: awaiting_payment -> in_progress -> dispatched -> completed
 *   Either side may cancel before production (refunds of anything paid are made through Paystack and noted).
 */
export type Status = (typeof schema.orderStatus.enumValues)[number];
export const STATUS_LABEL: Record<Status, string> = {
  awaiting_payment: "Awaiting payment", in_progress: "In progress", awaiting_approval: "Awaiting your approval", in_production: "In production",
  ready: "Ready", dispatched: "Dispatched", completed: "Completed", cancelled: "Cancelled",
};

export const COMMISSION_KEY = "commission_bps";
/** Printopia's commission when none has been set in admin: 5%, labelled and editable at /admin/plans. */
export const DEFAULT_COMMISSION_BPS = 500;

export async function commissionBps() {
  const [row] = await db.select({ value: schema.settings.value }).from(schema.settings).where(eq(schema.settings.key, COMMISSION_KEY)).limit(1);
  const v = Number(row?.value);
  return Number.isInteger(v) && v >= 0 && v <= 3000 ? v : DEFAULT_COMMISSION_BPS;
}

export async function sellerSettings(orgId: string) {
  const [row] = await db.select().from(schema.sellerSettings).where(eq(schema.sellerSettings.orgId, orgId)).limit(1);
  return row ?? null;
}

/** What the buyer pays next: the deposit (or the full amount) first, then the balance. */
export function amountDue(o: { totalMinor: number; paidMinor: number; depositBps: number }) {
  if (o.paidMinor >= o.totalMinor) return { amount: 0, purpose: "none" as const };
  if (o.paidMinor === 0) {
    const first = o.depositBps >= 10000 ? o.totalMinor : Math.ceil((o.totalMinor * o.depositBps) / 10000);
    return { amount: first, purpose: first >= o.totalMinor ? "full" as const : "deposit" as const };
  }
  return { amount: o.totalMinor - o.paidMinor, purpose: "balance" as const };
}

export class OrderError extends Error {}

type Delivery = { delivery: "collect" | "deliver"; optionId?: string; address: string; notes: string };

/** The delivery the buyer chose, checked against the seller's options. A flat fee is added to the total. */
function resolveDelivery(settings: Awaited<ReturnType<typeof sellerSettings>>, d: Delivery) {
  if (d.delivery === "collect") return { delivery: "collect" as const, deliveryAddress: "", deliveryOption: null, deliveryFeeMinor: 0 };
  const options = parseDeliveryOptions(settings?.deliveryOptions);
  if (d.address.trim().length < 5) throw new OrderError("Enter the delivery address.");
  if (!options.length) return { delivery: "deliver" as const, deliveryAddress: d.address, deliveryOption: null, deliveryFeeMinor: 0 };
  const o = options.find((x) => x.id === d.optionId);
  if (!o) throw new OrderError("Choose one of the seller’s delivery options.");
  return { delivery: "deliver" as const, deliveryAddress: d.address, deliveryOption: o, deliveryFeeMinor: o.feeMinor ?? 0 };
}

/** Place an order for a printer's service. Returns the new order's id. */
type StoredFile = { key: string; filename: string; mime: string; size: number };
/**
 * Place an order for a printer's service. Returns the new order's id.
 * From the bookshelf: `attach` are the publication's stored files (linked, not copied) and `proof` orders one copy
 * at the per-copy price, only from printers who offer samples.
 */
export async function placePrintOrder(s: Session, serviceId: string, sel: Selection, opts: Delivery & { design: "upload" | "request"; sample: boolean; files: File[]; attach?: StoredFile[]; publicationId?: string; proof?: boolean; title?: string }) {
  const row = await serviceById(serviceId);
  if (!row || !row.service.active || row.sellerSuspended) throw new OrderError("This service isn't available.");
  if (row.service.orgId === s.org.id) throw new OrderError("You can’t order from your own business.");
  if (opts.proof && row.service.sampleFeeMinor == null) throw new OrderError("This printer doesn’t print single proof copies.");
  let quote;
  try { quote = priceOf(row.template, opts.proof ? proofPricing(row.pricing) : row.pricing, opts.proof ? { ...sel, quantity: 1 } : sel); } catch (e) { if (e instanceof PriceError) throw new OrderError(e.message); throw e; }
  // A design service needs no artwork; everything else needs the buyer's files or a design request.
  const design = row.template.artwork === "none" ? "none" as const : opts.design;
  if (design === "request" && row.service.designFeeMinor == null) throw new OrderError("This printer doesn’t offer design. Upload your artwork instead.");
  if (design === "upload" && !opts.files.length && !opts.attach?.length) throw new OrderError("Upload your design, or ask the printer to design it.");
  if (opts.sample && row.service.sampleFeeMinor == null) throw new OrderError("This printer doesn’t offer samples for this service.");
  const designFee = design === "request" ? row.service.designFeeMinor ?? 0 : 0;
  const sample = opts.sample && !opts.proof;
  const sampleFee = sample ? row.service.sampleFeeMinor ?? 0 : 0;
  const [commission, settings] = await Promise.all([commissionBps(), sellerSettings(row.service.orgId)]);
  const ship = resolveDelivery(settings, opts);
  const id = randomUUID();
  const stored: StoredFile[] = design === "upload" ? [...(opts.attach ?? [])] : [];
  if (design === "upload") for (const f of opts.files.slice(0, 5)) stored.push(await storeOrderFile(id, f));
  await db.transaction(async (tx) => {
    await tx.insert(schema.orders).values({
      id, kind: "print", buyerOrgId: s.org.id, buyerUserId: s.user.id, sellerOrgId: row.service.orgId, serviceId: row.service.id,
      title: opts.title ?? row.service.title, spec: { template: row.template.id, selection: opts.proof ? { ...sel, quantity: 1 } : sel, summary: quote.summary, lines: quote.lines, discountBps: quote.discountBps, discountMinor: quote.discountMinor, kind: row.template.kind, leadTimeDays: row.service.leadTimeDays },
      quantity: quote.pieces, currency: row.service.currency, subtotalMinor: quote.totalMinor, designFeeMinor: designFee, sampleFeeMinor: sampleFee,
      totalMinor: quote.totalMinor + designFee + sampleFee + ship.deliveryFeeMinor, commissionBps: commission, depositBps: settings?.depositBps ?? 10000,
      designMode: design, sampleRequested: sample, notes: opts.notes, ...ship, publicationId: opts.publicationId ?? null, proofCopy: !!opts.proof,
    });
    if (stored.length) await tx.insert(schema.orderFiles).values(stored.map((f) => ({ orderId: id, orgId: s.org.id, purpose: "design", filename: f.filename, mimeType: f.mime, sizeBytes: f.size, storageKey: f.key })));
    await tx.insert(schema.orderEvents).values({ orderId: id, actorOrgId: s.org.id, actorUserId: s.user.id, type: "placed",
      note: [opts.proof ? "Proof copy (one copy) from the bookshelf." : opts.publicationId ? "Print run from the bookshelf." : "", design === "none" ? "" : design === "request" ? "Design requested from the printer." : `${stored.length} design file${stored.length === 1 ? "" : "s"} ${opts.attach?.length ? "attached" : "uploaded"}.`].filter(Boolean).join(" ") });
  });
  return { id, sellerOrgId: row.service.orgId, title: opts.title ?? row.service.title };
}

/** Place an order for a supplier's product. */
export async function placeSupplyOrder(s: Session, productId: string, quantity: number, opts: Delivery & { variant?: string }) {
  const row = await productById(productId);
  const p = row?.product;
  if (!p || !p.active || !p.priceMinor || row.seller.suspendedAt) throw new OrderError("This product isn't available to order.");
  if (p.orgId === s.org.id) throw new OrderError("You can’t order from your own store.");
  if (!Number.isInteger(quantity) || quantity < 1) throw new OrderError("Enter a whole quantity.");
  // With retail/wholesale tiers the unit price is the tier for the chosen size/grade that the quantity reaches.
  const offer = parseOffer(p.offer);
  let unit = p.priceMinor, summary = [`${quantity.toLocaleString("en")} × ${p.unitLabel}`];
  if (offer) {
    const variant = variantsOf(offer).find((x) => x.key === opts.variant);
    if (!variant) throw new OrderError("Choose a size and grade.");
    const tier = tierFor(offer, variant.key, quantity);
    const min = minQuantityOf(offer, variant.key);
    if (!tier) throw new OrderError(`The minimum order for ${variant.label} is ${min} ${p.unitLabel}${min === 1 ? "" : "s"}.`);
    unit = tier.unitPriceMinor;
    summary = [variant.label, `${tier.channel === "wholesale" ? "Wholesale" : "Retail"} price (from ${tier.minQuantity})`, ...summary];
  } else if (quantity < p.minQty) throw new OrderError(`The minimum order is ${p.minQty} ${p.unitLabel}${p.minQty === 1 ? "" : "s"}.`);
  if (p.stock != null && quantity > p.stock) throw new OrderError(`Only ${p.stock} in stock.`);
  const [commission, settings] = await Promise.all([commissionBps(), sellerSettings(p.orgId)]);
  const ship = resolveDelivery(settings, opts);
  const total = unit * quantity;
  const id = randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(schema.orders).values({
      id, kind: "supply", buyerOrgId: s.org.id, buyerUserId: s.user.id, sellerOrgId: p.orgId, productId: p.id, title: p.title,
      spec: { summary, unitPriceMinor: unit, unitLabel: p.unitLabel, ...(offer ? { variant: opts.variant } : {}) },
      quantity, currency: p.currency, subtotalMinor: total, totalMinor: total + ship.deliveryFeeMinor, commissionBps: commission, depositBps: settings?.depositBps ?? 10000,
      notes: opts.notes, ...ship,
    });
    await tx.insert(schema.orderEvents).values({ orderId: id, actorOrgId: s.org.id, actorUserId: s.user.id, type: "placed", note: "" });
  });
  return { id, sellerOrgId: p.orgId, title: p.title };
}

/** An order the viewer's organization is part of (as buyer or seller), or any order for staff. */
export async function orderFor(id: string, s: Session) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const buyer = schema.organizations;
  const [row] = await db.select({ order: schema.orders }).from(schema.orders).where(eq(schema.orders.id, id)).limit(1);
  if (!row) return null;
  const o = row.order;
  const role = o.buyerOrgId === s.org.id ? "buyer" as const : o.sellerOrgId === s.org.id ? "seller" as const : s.user.isAdmin ? "staff" as const : null;
  if (!role) return null;
  const [orgs, events, files, payments, review] = await Promise.all([
    db.select({ id: buyer.id, name: buyer.name, slug: buyer.slug, kind: buyer.kind }).from(buyer).where(or(eq(buyer.id, o.buyerOrgId), eq(buyer.id, o.sellerOrgId))),
    db.select({ e: schema.orderEvents, by: schema.organizations.name }).from(schema.orderEvents).leftJoin(schema.organizations, eq(schema.organizations.id, schema.orderEvents.actorOrgId)).where(eq(schema.orderEvents.orderId, id)).orderBy(schema.orderEvents.createdAt),
    db.select().from(schema.orderFiles).where(eq(schema.orderFiles.orderId, id)).orderBy(schema.orderFiles.createdAt),
    db.select().from(schema.orderPayments).where(eq(schema.orderPayments.orderId, id)).orderBy(desc(schema.orderPayments.createdAt)),
    db.select().from(schema.reviews).where(eq(schema.reviews.orderId, id)).limit(1),
  ]);
  return { order: o, role, buyer: orgs.find((x) => x.id === o.buyerOrgId)!, seller: orgs.find((x) => x.id === o.sellerOrgId)!, events, files, payments, review: review[0] ?? null };
}

export async function ordersOf(orgId: string, as: "buyer" | "seller") {
  const other = schema.organizations;
  return db.select({ order: schema.orders, other: { name: other.name, slug: other.slug } }).from(schema.orders)
    .innerJoin(other, eq(other.id, as === "buyer" ? schema.orders.sellerOrgId : schema.orders.buyerOrgId))
    .where(as === "buyer" ? eq(schema.orders.buyerOrgId, orgId) : eq(schema.orders.sellerOrgId, orgId))
    .orderBy(desc(schema.orders.createdAt)).limit(100);
}

/**
 * One status step, atomically: only from the allowed statuses, only by the right side, plus an optional extra
 * condition; the timeline event is written by the same statement. Returns false if nothing changed.
 */
export async function step(s: Session, orderId: string, a: { as: "buyer" | "seller"; from: Status[]; to: Status; type: string; note?: string; when?: ReturnType<typeof sql> }) {
  const side = a.as === "buyer" ? sql`buyer_org_id` : sql`seller_org_id`;
  const res = await db.execute(sql`with u as (
      update orders set status = ${a.to}, updated_at = now()${a.to === "completed" ? sql`, completed_at = now()` : sql``}
      where id = ${orderId} and ${side} = ${s.org.id} and status in (${sql.join(a.from.map((x) => sql`${x}`), sql`, `)})${a.when ? sql` and ${a.when}` : sql``}
      returning id)
    insert into order_events (order_id, actor_org_id, actor_user_id, type, note)
    select id, ${s.org.id}, ${s.user.id}, ${a.type}, ${a.note ?? ""} from u returning order_id`);
  return res.rows.length > 0;
}

/** Add files to an order (buyer: more artwork; seller: proofs or sample photos) with a timeline note. */
export async function addFiles(s: Session, orderId: string, purpose: "design" | "proof", files: File[], note: string) {
  const stored: StoredFile[] = [];
  for (const f of files.slice(0, 5)) stored.push(await storeOrderFile(orderId, f));
  if (!stored.length) return;
  await db.transaction(async (tx) => {
    await tx.insert(schema.orderFiles).values(stored.map((f) => ({ orderId, orgId: s.org.id, purpose, filename: f.filename, mimeType: f.mime, sizeBytes: f.size, storageKey: f.key })));
    await tx.insert(schema.orderEvents).values({ orderId, actorOrgId: s.org.id, actorUserId: s.user.id, type: purpose === "proof" ? "files_proof" : "files_design", note });
  });
}
