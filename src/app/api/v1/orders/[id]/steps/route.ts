import { z } from "zod";
import { apiWriter, readJson, route, uuidParam } from "@/lib/api/http";
import { runStep } from "@/lib/orders/flow";

export const dynamic = "force-dynamic";

/** POST { step: start|approve|changes|ready|dispatch|received|cancelBuyer|cancelSeller, note? } */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ step: z.string().max(20), note: z.string().max(1000).default("") }));
  await runStep(s, uuidParam(id, "That order"), b.step, b.note);
  return { ok: true };
});
