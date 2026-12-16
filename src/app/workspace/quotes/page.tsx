import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { OPPORTUNITY, opportunityKinds } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { bidsBy } from "@/lib/data/opportunities";
import { formatDate, money, plural } from "@/lib/format";

const STATUS = { submitted: "Awaiting decision", withdrawn: "Withdrawn", awarded: "Won", not_selected: "Not selected" } as const;

export default async function QuotesPage() {
  const s = await requireSession();
  if (!opportunityKinds.some((k) => OPPORTUNITY[k].bidders === s.org.kind)) return <><PageHead title="Quotations" /><p className="muted">Quotations are sent by printing businesses and suppliers. <Link href="/workspace/requests">See what you have received</Link>.</p></>;
  const rows = await bidsBy(s.org.id);
  return (
    <>
      <PageHead title={s.org.kind === "printer" ? "Quotations and bids" : "Quotations sent"} intro="Each is visible only to you and the buyer." action={<Link className="btn" href={s.org.kind === "supplier" ? "/suppliers?tab=requests" : "/jobs"}>Find work</Link>} />
      {rows.length ? (
        <div className="table-scroll">
          <table className="ws-table">
            <thead><tr><th scope="col">Opportunity</th><th scope="col">Price</th><th scope="col">Lead time</th><th scope="col">Status</th></tr></thead>
            <tbody>{rows.map(({ bid, op, owner }) => (
              <tr key={bid.id}>
                <th scope="row"><Link href={`/opportunities/${op.id}`}>{op.title}</Link><br /><span className="muted small">{OPPORTUNITY[op.kind].label} · {owner.name} · closes {formatDate(op.closesOn)}</span></th>
                <td>{money(bid.currency, bid.amountMinor)}</td>
                <td>{plural(bid.leadTimeDays, "day")}</td>
                <td><span className={`badge ${bid.status === "awarded" ? "ok" : bid.status === "submitted" ? "info" : ""}`}>{STATUS[bid.status]}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="muted">Nothing sent yet.</p>}
    </>
  );
}
