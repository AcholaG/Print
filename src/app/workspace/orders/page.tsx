import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { formatDate, money } from "@/lib/format";
import { ordersOf, STATUS_LABEL } from "@/lib/orders/orders";

/** Orders this organization placed, and (for printers and suppliers) orders it received. */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const s = await requireSession();
  const sells = s.org.kind === "printer" || s.org.kind === "supplier";
  const tab = (await searchParams).tab === "bought" || !sells ? "bought" : "sold";
  const rows = await ordersOf(s.org.id, tab === "bought" ? "buyer" : "seller");
  return (
    <>
      <PageHead title="Orders" intro={tab === "sold" ? "Orders from your clients. Open one to send proofs, update progress and record payments." : "What you’ve ordered on Printopia."} />
      {sells ? <div className="tabs ws-tabs"><Link className={tab === "sold" ? "current" : ""} href="/workspace/orders">Received</Link><Link className={tab === "bought" ? "current" : ""} href="/workspace/orders?tab=bought">Placed</Link></div> : null}
      {rows.length ? (
        <div className="table-scroll"><table className="ws-table">
          <thead><tr><th scope="col">Order</th><th scope="col">{tab === "sold" ? "Client" : "Seller"}</th><th scope="col">Total</th><th scope="col">Paid</th><th scope="col">Status</th><th scope="col">Placed</th></tr></thead>
          <tbody>{rows.map(({ order: o, other }) => (
            <tr key={o.id}><td><Link href={`/workspace/orders/${o.id}`}><b>#{o.number}</b> {o.title}</Link></td><td>{other.name}</td><td>{money(o.currency, o.totalMinor)}</td><td>{money(o.currency, o.paidMinor)}</td><td>{STATUS_LABEL[o.status]}</td><td>{formatDate(o.createdAt)}</td></tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted">{tab === "sold" ? "No orders yet. Clients order from your services and store." : <>No orders yet. <Link href="/companies?tab=printer">Find a printer</Link>.</>}</p>}
    </>
  );
}
