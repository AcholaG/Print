import Link from "next/link";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { hasListings } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { listStore } from "@/lib/catalog/data";
import { money } from "@/lib/format";

/** The store: products with prices (and stock) that buyers can order and pay for on Printopia. */
export default async function ListingsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const s = await requireSession();
  if (!hasListings(s.org.kind)) return <><PageHead title="Store" /><p className="muted">The store is for suppliers and printing businesses.</p></>;
  const [rows, sp] = await Promise.all([listStore({ orgId: s.org.id, includeHidden: true }), searchParams]);
  return (
    <>
      <PageHead title={s.org.kind === "supplier" ? "Store" : "Products"} intro="Products with a price can be ordered and paid for on Printopia. Shown on your profile and in the supplier marketplace." action={<Link className="btn" href="/workspace/listings/new">Add product</Link>} />
      {sp.saved ? <Notice>Saved.</Notice> : null}
      {rows.length ? (
        <div className="table-scroll"><table className="ws-table">
          <thead><tr><th scope="col">Product</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">Shown</th><th scope="col"><span className="vh">Edit</span></th></tr></thead>
          <tbody>{rows.map(({ product: p }) => (
            <tr key={p.id}><td><b>{p.title}</b><br /><span className="muted small">{p.category}</span></td><td>{p.priceMinor ? `${money(p.currency, p.priceMinor)} / ${p.unitLabel}` : <span className="muted">No price</span>}</td><td>{p.stock ?? <span className="muted">Not tracked</span>}</td><td>{p.active ? "Yes" : "Hidden"}</td><td><Link href={`/workspace/listings/${p.id}`}>Edit</Link></td></tr>
          ))}</tbody>
        </table></div>
      ) : <p className="muted">No products yet. <Link href="/workspace/listings/new">Add your first</Link>.</p>}
    </>
  );
}
