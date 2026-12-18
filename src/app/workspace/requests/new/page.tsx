import Link from "next/link";
import { OpportunityForm } from "@/components/forms/WorkForms";
import { PageHead } from "@/components/workspace/PageHead";
import { CAN_POST, kindFromParam, OPPORTUNITY } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { canShortlist, shortlistOf } from "@/lib/data/shortlists";

const intro = {
  print_job: "Describe the job once. Printing businesses send quotations, and you compare them side by side. Only you see the prices.",
  tender: "A tender for printers or suppliers: open to all, or by invitation to businesses on your shortlist. Bids are confidential to you; compare and award here.",
  trade_printing: "Subcontract work or capacity to other printing businesses. Quotations stay between you and each printer.",
  supply_request: "Ask suppliers for paper, boards, inks, equipment or services. Matching suppliers can quote.",
} as const;

export default async function NewRequestPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const s = await requireSession();
  const kinds = CAN_POST[s.org.kind];
  if (!kinds.length) return <><PageHead title="Post a request" /><p className="muted">Supplier accounts quote on printers’ supply requests rather than posting them. <Link href="/suppliers?tab=requests">See supply requests</Link>.</p></>;
  const asked = kindFromParam((await searchParams).kind);
  const kind = asked && kinds.includes(asked) ? asked : kinds[0];
  const shortlist = kinds.includes("tender") && canShortlist(s.org.kind) ? await shortlistOf(s.org.id) : undefined;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/requests">Requests</Link> / New</p>
      <PageHead title={`Post a ${OPPORTUNITY[kind].label.toLowerCase()}`} intro={intro[kind]} />
      <OpportunityForm kinds={kinds} kind={kind} location={s.org.location} shortlist={shortlist?.map(({ org }) => ({ id: org.id, kind: org.kind, name: org.name, location: org.location, verified: !!org.verifiedAt }))} />
    </>
  );
}
