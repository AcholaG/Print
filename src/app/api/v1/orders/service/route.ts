import { z } from "zod";
import { apiWriter, readJsonOrForm, route } from "@/lib/api/http";
import { deliveryFrom, deliveryInput } from "@/lib/api/present";
import { selectionSchema } from "@/lib/catalog/pricing";
import { filesFrom } from "@/lib/media";
import { announceOrder } from "@/lib/orders/flow";
import { placePrintOrder } from "@/lib/orders/orders";

export const dynamic = "force-dynamic";

/**
 * POST (JSON, or multipart with "data" = the JSON and up to 5 "designFiles"):
 * { serviceId, selection, design: "upload"|"request", sample?, delivery, deliveryOptionId?, address?, notes? } → { id }.
 * The server prices the order again; the app's quote is only a preview.
 */
export const POST = route(async (req) => {
  const s = await apiWriter();
  const { data: b, form } = await readJsonOrForm(req, z.object({ serviceId: z.string().uuid(), selection: selectionSchema, design: z.enum(["upload", "request"]).default("upload"), sample: z.boolean().default(false), ...deliveryInput }));
  const files = b.design === "upload" && form ? filesFrom(form, "designFiles") : [];
  const placed = await placePrintOrder(s, b.serviceId, b.selection, { ...deliveryFrom(b), design: b.design, sample: b.sample, files });
  await announceOrder(placed.id);
  return { id: placed.id };
});
