import { apiSession, route } from "@/lib/api/http";
import { orderSummary } from "@/lib/api/present";
import { ordersOf } from "@/lib/orders/orders";

export const dynamic = "force-dynamic";

/** GET ?as=buyer|seller : this organization's orders (latest 100). */
export const GET = route(async (req) => {
  const s = await apiSession();
  const as = new URL(req.url).searchParams.get("as") === "seller" ? "seller" : "buyer";
  const rows = await ordersOf(s.org.id, as);
  return { orders: rows.map((r) => orderSummary(r.order, r.other)) };
});
