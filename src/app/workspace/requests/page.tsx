import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { CAN_POST, OPPORTUNITY } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { isOpen, postedBy } from "@/lib/data/opportunities";
import { formatDate } from "@/lib/format";

export default async function RequestsPage() {
  const s = await requireSession();
  const kinds = CAN_POST[s.org.kind];
  if (!kinds.length) return <><PageHead title="Requests" /><p className="muted">Supplier accounts quote on requests; see <Link href="/workspace/quotes">your quotations</Link>.</p></>;
  const rows = await postedBy(s.org.id);
  const title = s.org.kind === "individual" ? "My print jobs" : s.org.kind === "corporate" ? "Tenders and requests" : "My requests";
  return (
    <>
      <PageHead title={title} intro="Everything you have posted. Each one lines up its quotations for you to compare; bidders never see each other’s prices." action={<Link className="btn" href="/workspace/requests/new">Post new</Link>} />
      {rows.length ? (
        <div className="table-scroll">
          <table className="ws-table">
            <thead><tr><th scope="col">Request</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Quotations</th><th scope="col">Closes</th></tr></thead>
            <tbody>{rows.map(({ op, bids }) => (
              <tr key={op.id}>
                <th scope="row"><Link href={`/workspace/requests/${op.id}`}>{op.title}</Link><br /><span className="muted small">{op.quantity} · {op.location}</span></th>
                <td>{OPPORTUNITY[op.kind].label}</td>
                <td><span className={`badge ${op.status === "awarded" ? "ok" : isOpen(op) ? "info" : ""}`}>{op.status === "awarded" ? "Awarded" : isOpen(op) ? "Open" : op.status === "cancelled" ? "Cancelled" : "Closed"}</span></td>
                <td>{bids}</td>
                <td>{formatDate(op.closesOn)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="muted">Nothing posted yet. <Link href="/workspace/requests/new">Post your first</Link>.</p>}
    </>
  );
}
