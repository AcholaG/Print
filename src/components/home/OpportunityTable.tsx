import Link from "next/link";
import { ACCOUNT, OPPORTUNITY } from "@/lib/accounts";
import { formatDate } from "@/lib/format";
import type { listOpen } from "@/lib/data/opportunities";

type Rows = Awaited<ReturnType<typeof listOpen>>;

/** A compact table of open opportunities. Bids are private, so it never shows counts or amounts quoted. */
export function OpportunityTable({ rows, showKind = false, caption }: { rows: Rows; showKind?: boolean; caption: string }) {
  return (
    <div className="table-wrap">
      <table className="op-table">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Opportunity</th><th scope="col">Quantity</th><th scope="col">Location</th><th scope="col">Closes</th></tr></thead>
        <tbody>{rows.map(({ op, owner }) => (
          <tr key={op.id}>
            <td><Link href={`/opportunities/${op.id}`}><b>{op.title}</b></Link><small className="muted">{showKind ? `${OPPORTUNITY[op.kind].label} · ` : ""}{owner.name} · {ACCOUNT[owner.kind].short}</small></td>
            <td>{op.quantity}</td>
            <td>{op.location.split(",")[0]}</td>
            <td className="nowrap">{formatDate(op.closesOn)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
