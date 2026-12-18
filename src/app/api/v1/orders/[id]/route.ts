import { notFound, apiSession, route, uuidParam } from "@/lib/api/http";
import { amountDue, orderSummary } from "@/lib/api/present";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { orderFor } from "@/lib/orders/orders";
import { STEPS } from "@/lib/orders/flow";

export const dynamic = "force-dynamic";

/**
 * GET: one order for its buyer or seller: spec, prices, timeline, files (download at the given path with the same
 * Authorization header), payments, what's due, and the steps this side can take now.
 */
export const GET = route<{ id: string }>(async (_, { id }) => {
  const s = await apiSession();
  const d = await orderFor(uuidParam(id, "That order"), s);
  if (!d) throw notFound("That order");
  const o = d.order;
  const side = d.role === "staff" ? null : d.role;
  const due = amountDue(o);
  const steps = side ? Object.entries(STEPS).filter(([, def]) => def.as === side && def.from.includes(o.status)).map(([name]) => name) : [];
  return {
    order: {
      ...orderSummary(o), role: d.role, spec: o.spec, subtotalMinor: o.subtotalMinor, designFeeMinor: o.designFeeMinor, sampleFeeMinor: o.sampleFeeMinor,
      deliveryFeeMinor: o.deliveryFeeMinor, depositBps: o.depositBps, designMode: o.designMode, sampleRequested: o.sampleRequested, notes: o.notes,
      delivery: o.delivery, deliveryAddress: o.deliveryAddress, deliveryOption: o.deliveryOption ? parseDeliveryOptions([o.deliveryOption])[0] ?? null : null,
      publicationId: o.publicationId, completedAt: o.completedAt,
    },
    buyer: d.buyer, seller: d.seller,
    due: { amountMinor: due.amount, purpose: due.purpose },
    // Candidates: the server still checks each (e.g. dispatch needs full payment, "start" only without a proof to approve).
    steps,
    events: d.events.map((e) => ({ type: e.e.type, note: e.e.note, by: e.by, at: e.e.createdAt })),
    files: d.files.map((f) => ({ id: f.id, purpose: f.purpose, filename: f.filename, sizeBytes: f.sizeBytes, mine: f.orgId === s.org.id, createdAt: f.createdAt, download: `/orders/files/${f.id}` })),
    payments: d.payments.map((p) => ({ purpose: p.purpose, method: p.method, status: p.status, amountMinor: p.amountMinor, createdAt: p.createdAt })),
    review: d.review ? { rating: d.review.rating, body: d.review.body } : null,
  };
});
