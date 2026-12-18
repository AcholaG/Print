import { z } from "zod";
import { notFound, readJson, route, uuidParam } from "@/lib/api/http";
import { serviceById } from "@/lib/catalog/data";
import { priceOf, selectionSchema } from "@/lib/catalog/pricing";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { amountDue, sellerSettings } from "@/lib/orders/orders";

export const dynamic = "force-dynamic";

/**
 * POST { selection, design?: "upload"|"request", sample?: boolean, deliveryOptionId? } → the price the server would
 * charge: lines, discount, fees, delivery, total and what's due first. No account needed. The order is priced again.
 */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const row = await serviceById(uuidParam(id, "That service"));
  if (!row || !row.service.active || row.sellerSuspended) throw notFound("That service");
  const b = await readJson(req, z.object({ selection: selectionSchema, design: z.enum(["upload", "request"]).optional(), sample: z.boolean().optional(), deliveryOptionId: z.string().max(16).optional() }));
  const quote = priceOf(row.template, row.pricing, b.selection);
  const settings = await sellerSettings(row.service.orgId);
  const designFeeMinor = row.template.artwork !== "none" && b.design === "request" ? row.service.designFeeMinor ?? 0 : 0;
  const sampleFeeMinor = b.sample ? row.service.sampleFeeMinor ?? 0 : 0;
  const option = parseDeliveryOptions(settings?.deliveryOptions).find((o) => o.id === b.deliveryOptionId) ?? null;
  const deliveryFeeMinor = option?.feeMinor ?? 0;
  const totalMinor = quote.totalMinor + designFeeMinor + sampleFeeMinor + deliveryFeeMinor;
  const depositBps = settings?.depositBps ?? 10000;
  return { currency: row.service.currency, ...quote, designFeeMinor, sampleFeeMinor, deliveryFeeMinor, deliveryAgreed: !!option && option.feeMinor == null, totalMinor, depositBps,
    dueNowMinor: amountDue({ totalMinor, paidMinor: 0, depositBps }).amount };
});
