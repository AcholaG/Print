import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { hasListings } from "@/lib/accounts";
import { requireSession } from "@/lib/auth";
import { listProducts } from "@/lib/data/misc";

export default async function ListingsPage() {
  const s = await requireSession();
  if (!hasListings(s.org.kind)) return <><PageHead title="Products and services" /><p className="muted">Listings are for printing businesses and suppliers.</p></>;
  const rows = await listProducts({ orgId: s.org.id });
  return (
    <>
      <PageHead title="Products and services" intro="Shown on your profile and in the supplier marketplace." action={<Link className="btn" href="/workspace/listings/new">Add listing</Link>} />
      {rows.length ? <ul className="ws-list">{rows.map(({ product: p }) => <li key={p.id}><b>{p.title}</b><span className="muted">{p.category}</span><span className="ws-list-text">{p.description}</span>{s.org.kind === "supplier" ? <Link className="secondary fit" href={`/workspace/listings/${p.id}`}>Edit listing</Link> : null}</li>)}</ul>
        : <p className="muted">No listings yet. <Link href="/workspace/listings/new">Add your first</Link>.</p>}
    </>
  );
}
