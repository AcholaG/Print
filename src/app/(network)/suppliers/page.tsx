import { ProductCard } from "@/components/catalog/Cards";
import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { Empty, PageIntro } from "@/components/ui";
import { OpportunityCard } from "@/components/network/Cards";
import { Filters } from "@/components/network/Filters";
import { canPost, hasListings } from "@/lib/accounts";
import { listProducts } from "@/lib/data/misc";
import { listOpen } from "@/lib/data/opportunities";
import { clean, viewerContext, type Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Supplier marketplace | Printopia" };

export default async function SuppliersPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = clean(sp.q), region = clean(sp.in);
  const [{ s, viewer, saved }, requests, products] = await Promise.all([viewerContext(), sp.tab === "products" ? [] : listOpen({ kinds: ["supply_request"], q, region }), sp.tab === "requests" ? [] : listProducts({ q, region })]);
  return (
    <>
      <PageIntro eyebrow="Supplier marketplace" title="Supplier marketplace" subtitle="Paper, boards, inks, machinery and technical services for printers, and the supply requests suppliers quote on."
        action={s && hasListings(s.org.kind) ? <Link className="primary" href="/workspace/listings/new"><Plus size={18} />Add listing</Link> : null} />
      <Filters tabs={[{ value: "", label: "All" }, { value: "requests", label: "Supply requests" }, { value: "products", label: "Store" }]} />
      {sp.tab !== "products" ? (
        <>
          <div className="split section-heading"><h2>Supply requests</h2>{s && canPost(s.org.kind, "supply_request") ? <Link className="secondary" href="/workspace/requests/new?kind=supply"><Plus size={16} /> Request supplies</Link> : null}</div>
          {requests.length ? requests.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back="/suppliers" />) : <Empty>No open supply requests match.</Empty>}
        </>
      ) : null}
      {sp.tab !== "requests" ? (
        <>
          <h2 className="section-heading">Store</h2>
          <div className="buy-grid">
            {products.length ? products.map(({ product: p, supplier }) => <ProductCard key={p.id} row={{ product: p, seller: { ...supplier, verifiedAt: null } }} />) : <Empty>No matching products.</Empty>}
          </div>
        </>
      ) : null}
    </>
  );
}
