import { z } from "zod";
import { apiWriter, readJson, route, uuidParam } from "@/lib/api/http";
import { deliveryFrom, deliveryInput } from "@/lib/api/present";
import { placePodOrder } from "@/lib/orders/flow";

export const dynamic = "force-dynamic";

/** POST { serviceId, proof?: boolean, quantity?, sample?, delivery, deliveryOptionId?, address?, notes? } → { id } (the order). */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ serviceId: z.string().uuid(), proof: z.boolean().default(false), quantity: z.number().int().min(1).max(1e6).default(1), sample: z.boolean().default(false), ...deliveryInput }));
  const placed = await placePodOrder(s, { ...deliveryFrom(b), publicationId: uuidParam(id, "That item"), serviceId: b.serviceId, proof: b.proof, quantity: b.quantity, sample: b.sample });
  return { id: placed.id };
});
