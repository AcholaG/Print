import { z } from "zod";
import { apiWriter, readJson, route, uuidParam } from "@/lib/api/http";
import { reviewJob } from "@/lib/opportunities-write";

export const dynamic = "force-dynamic";

/** POST { rating: 1-5, body? }: review the business you awarded, once the job is completed. */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ rating: z.number().int().min(1).max(5), body: z.string().max(2000).default("") }));
  await reviewJob(s, uuidParam(id), b.rating, b.body);
  return { ok: true };
});
