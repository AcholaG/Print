import { z } from "zod";
import { apiWriter, readJson, route, uuidParam } from "@/lib/api/http";
import { placeBid, withdrawOwnBid } from "@/lib/opportunities-write";

export const dynamic = "force-dynamic";

/** POST { amountMinor, promotionalAmountMinor?, leadTimeDays, details }: submit or replace your bid (suppliers may add a lower promotional price). */
export const POST = route<{ id: string }>(async (req, { id }) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ amountMinor: z.number().int().positive().max(1e13), promotionalAmountMinor: z.number().int().positive().max(1e13).nullable().optional(), leadTimeDays: z.number().int().min(1).max(365), details: z.string().max(3000) }));
  return placeBid(s, uuidParam(id, "That opportunity"), { standardMinor: b.amountMinor, promotionalMinor: b.promotionalAmountMinor ?? null, leadTimeDays: b.leadTimeDays, details: b.details });
});

/** DELETE: withdraw your bid while it's still under consideration. */
export const DELETE = route<{ id: string }>(async (_, { id }) => {
  const s = await apiWriter();
  return { withdrawn: await withdrawOwnBid(s, uuidParam(id, "That opportunity")) };
});
