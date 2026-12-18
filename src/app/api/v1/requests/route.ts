import { apiSession, route } from "@/lib/api/http";
import { opportunityCard } from "@/lib/api/present";
import { postedBy } from "@/lib/data/opportunities";

export const dynamic = "force-dynamic";

/** GET: what this organization posted (jobs, tenders, trade printing, supply requests), with bid counts. */
export const GET = route(async () => {
  const s = await apiSession();
  const rows = await postedBy(s.org.id);
  return { requests: rows.map((r) => ({ ...opportunityCard(r.op), bids: r.bids, reviewed: r.reviewed })) };
});
