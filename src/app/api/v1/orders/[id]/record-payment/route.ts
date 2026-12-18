import { apiWriter, route, uuidParam } from "@/lib/api/http";
import { notifyOrder } from "@/lib/notify";
import { orderRow } from "@/lib/orders/flow";
import { recordOfflinePayment } from "@/lib/orders/payments";

export const dynamic = "force-dynamic";

/** POST: while online payment is off, the seller records that the buyer paid what was due directly. */
export const POST = route<{ id: string }>(async (_, { id }) => {
  const s = await apiWriter();
  await recordOfflinePayment(s, uuidParam(id, "That order"));
  const o = await orderRow(id);
  if (o) notifyOrder(o.buyerOrgId, o, "Payment recorded", "The seller recorded your payment.");
  return { ok: true };
});
