import { z } from "zod";
import { ApiError, apiWriter, readJson, route, uuidParam } from "@/lib/api/http";
import { awardOpportunity } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** POST { bidId }: the owner awards one bid; every bidder is told the outcome (never anyone's price). */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const { bidId } = await readJson(req, z.object({ bidId: z.string().uuid() }));
  if (!(await awardOpportunity(uuidParam(id), s.org.id, bidId))) throw new ApiError(409, "conflict", "That bid can’t be awarded now.");
  return { ok: true };
});
