import { apiWriter, route, uuidParam } from "@/lib/api/http";
import { startOrderPayment } from "@/lib/orders/payments";

export const dynamic = "force-dynamic";

/**
 * POST: start paying what's due (buyer). Returns Paystack's checkout URL: open it in the in-app browser; after paying,
 * Paystack returns to the website's order page. Then reload the order (payment is confirmed on the server, not by the app).
 */
export const POST = route<{ id: string }>(async (_, { id }) => {
  const s = await apiWriter();
  return { url: await startOrderPayment(s, uuidParam(id, "That order")) };
});
