import { z } from "zod";
import { apiWriter, readJson, route } from "@/lib/api/http";
import { deliveryFrom, deliveryInput } from "@/lib/api/present";
import { announceOrder } from "@/lib/orders/flow";
import { placeSupplyOrder } from "@/lib/orders/orders";

export const dynamic = "force-dynamic";

/** POST { productId, quantity, variant? (size|grade key of a price tier), delivery, deliveryOptionId?, address?, notes? } → { id } */
export const POST = route(async (req) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ productId: z.string().uuid(), quantity: z.number().int().min(1).max(1e9), variant: z.string().max(170).optional(), ...deliveryInput }));
  const placed = await placeSupplyOrder(s, b.productId, b.quantity, { ...deliveryFrom(b), variant: b.variant });
  await announceOrder(placed.id);
  return { id: placed.id };
});
