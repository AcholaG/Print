import { apiSession, route } from "@/lib/api/http";
import { bidOut } from "@/lib/api/present";
import { bidsBy } from "@/lib/data/opportunities";

export const dynamic = "force-dynamic";

/** GET: this organization's own bids and quotations, with each opportunity's status. */
export const GET = route(async () => {
  const s = await apiSession();
  const rows = await bidsBy(s.org.id);
  return { bids: rows.map((r) => ({ ...bidOut(r.bid), opportunity: r.op, owner: r.owner })) };
});
