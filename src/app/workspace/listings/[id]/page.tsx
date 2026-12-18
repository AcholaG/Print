import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteProduct } from "@/app/actions/catalog";
import { ProductForm } from "@/components/forms/CatalogForms";
import { parseOffer } from "@/lib/catalogue";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { productById } from "@/lib/catalog/data";

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const row = await productById((await params).id);
  if (!row || row.product.orgId !== s.org.id) notFound();
  const p = row.product;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/listings">Store</Link> / {p.title}</p>
      <PageHead title={p.title} action={<form action={deleteProduct}><input type="hidden" name="id" value={p.id} /><button className="text-btn danger">Delete</button></form>} />
      <ProductForm existing={{ id: p.id, title: p.title, category: p.category, description: p.description, unitLabel: p.unitLabel, currency: p.currency, priceMinor: p.priceMinor, stock: p.stock, minQty: p.minQty, active: p.active, offer: parseOffer(p.offer) }} />
    </>
  );
}
