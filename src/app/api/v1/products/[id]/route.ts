import { notFound, route, uuidParam } from "@/lib/api/http";
import { productCard } from "@/lib/api/present";
import { productById } from "@/lib/catalog/data";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { sellerSettings } from "@/lib/orders/orders";

export const dynamic = "force-dynamic";

/** GET: one product with its price tiers, the seller's deposit and delivery options. */
export const GET = route<{ id: string }>(async (_, { id }) => {
  const row = await productById(uuidParam(id, "That product"));
  if (!row || !row.product.active || row.seller.suspendedAt) throw notFound("That product");
  const settings = await sellerSettings(row.product.orgId);
  return { product: { ...productCard(row), depositBps: settings?.depositBps ?? 10000, deliveryOptions: parseDeliveryOptions(settings?.deliveryOptions) } };
});
