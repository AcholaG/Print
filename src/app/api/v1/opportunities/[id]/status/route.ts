import { z } from "zod";
import { apiWriter, readJson, route, uuidParam } from "@/lib/api/http";
import { setOpportunityState } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** POST { status: "open"|"closed"|"cancelled" }: the owner reopens, closes or cancels (never after an award). */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const { status } = await readJson(req, z.object({ status: z.enum(["open", "closed", "cancelled"]) }));
  await setOpportunityState(uuidParam(id), s.org.id, status);
  return { ok: true };
});
