import { notFound, route, uuidParam } from "@/lib/api/http";
import { serviceDetail } from "@/lib/api/present";
import { serviceById } from "@/lib/catalog/data";
import { sellerSettings } from "@/lib/orders/orders";

export const dynamic = "force-dynamic";

/** GET: one service with its template, prices, fees, deposit and the printer's delivery options. */
export const GET = route<{ id: string }>(async (_, { id }) => {
  const row = await serviceById(uuidParam(id, "That service"));
  if (!row || !row.service.active || row.sellerSuspended) throw notFound("That service");
  return { service: serviceDetail(row, await sellerSettings(row.service.orgId)) };
});
