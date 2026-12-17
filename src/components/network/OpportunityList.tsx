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
  tender: "Printing and supply contracts from companies and institutions. Browse opportunities open for bids. Your bid stays confidential.",
  trade_printing: "Printers subcontracting work or capacity to other printers. Requests and quotations stay between the two businesses.",
  supply_request: "Materials and equipment printers need now.",
};

export async function OpportunityList({ kind, searchParams }: { kind: OpportunityKind; searchParams: Search }) {
  const sp = await searchParams;
  const tenderAudience = kind === "tender" && (sp.audience === "printer" || sp.audience === "supplier") ? sp.audience : undefined;
  const [{ s, viewer, saved }, rows] = await Promise.all([viewerContext(), listOpen({ kinds: [kind], tenderAudience, q: clean(sp.q), region: clean(sp.in) })]);
  const meta = OPPORTUNITY[kind];
  const title = kind === "tender" ? "Corporate Jobs" : meta.plural;
  const action = s && canPost(s.org.kind, kind) ? <Link className="primary" href={`/workspace/requests/new?kind=${meta.param}`}><Plus size={18} />Post {meta.label.toLowerCase()}</Link> : !s ? <Link className="secondary" href="/sign-up">Join to post or bid</Link> : null;
  return (
    <>
      <PageIntro eyebrow={kind === "tender" ? "Printing contracts" : meta.plural} title={title} subtitle={copy[kind]} action={action} />
      {kind === "tender" ? <nav className="inline-actions" aria-label="Tender eligibility">
        {[["", "All tenders"], ["printer", "For printers"], ["supplier", "For suppliers"]].map(([audience, label]) => {
          const query = new URLSearchParams();
          if (audience) query.set("audience", audience);
          if (sp.q) query.set("q", sp.q);
          if (sp.in) query.set("in", sp.in);
          return <Link key={label} className={audience === (tenderAudience ?? "") ? "primary" : "secondary"} aria-current={audience === (tenderAudience ?? "") ? "page" : undefined} href={query.size ? `/tenders?${query}` : "/tenders"}>{label}</Link>;
        })}
      </nav> : null}
      <Filters />
      {rows.length ? rows.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back={meta.path} />) : <Empty>No open {meta.plural.toLowerCase()} match.</Empty>}
    </>
  );
}
