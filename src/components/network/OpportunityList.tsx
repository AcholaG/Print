import Link from "next/link";
import { Plus } from "lucide-react";
import { Empty, PageIntro } from "@/components/ui";
import { OpportunityCard } from "./Cards";
import { Filters } from "./Filters";
import { canPost, OPPORTUNITY, type OpportunityKind } from "@/lib/accounts";
import { listOpen } from "@/lib/data/opportunities";
import { clean, viewerContext, type Search } from "@/lib/viewer";

const copy: Record<OpportunityKind, string> = {
  print_job: "Print work posted by clients. Printing businesses send quotations; only the client sees them.",
  tender: "Private tenders from companies and institutions, including Industrial Journal manufacturers. Bids are confidential. Public government tenders are submitted through official channels.",
  trade_printing: "Printers subcontracting work or capacity to other printers. Requests and quotations stay between the two businesses.",
  supply_request: "Materials and equipment printers need now.",
};

export async function OpportunityList({ kind, searchParams }: { kind: OpportunityKind; searchParams: Search }) {
  const sp = await searchParams;
  const [{ s, viewer, saved }, rows] = await Promise.all([viewerContext(), listOpen({ kinds: [kind], q: clean(sp.q), region: clean(sp.in) })]);
  const meta = OPPORTUNITY[kind];
  const action = s && canPost(s.org.kind, kind) ? <Link className="primary" href={`/workspace/requests/new?kind=${meta.param}`}><Plus size={18} />Post {meta.label.toLowerCase()}</Link> : !s ? <Link className="secondary" href="/sign-up">Join to post or bid</Link> : null;
  return (
    <>
      <PageIntro eyebrow={meta.plural} title={meta.plural} subtitle={copy[kind]} action={action} />
      <Filters />
      {rows.length ? rows.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back={meta.path} />) : <Empty>No open {meta.plural.toLowerCase()} match.</Empty>}
    </>
  );
}
