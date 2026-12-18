import { apiWriter, route, uuidParam } from "@/lib/api/http";
import { completeAwarded } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** POST: the owner confirms the awarded work was delivered (then it can be reviewed). */
export const POST = route<{ id: string }>(async (_, { id }) => {
  const s = await apiWriter();
  await completeAwarded(uuidParam(id), s.org.id);
  return { ok: true };
});
