import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BadgeCheck } from "lucide-react";
import { ProductOrderForm } from "@/components/forms/OrderBuilder";
import { Avatar } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { productById } from "@/lib/catalog/data";
import { money } from "@/lib/format";
import { logoUrl, mediaUrl } from "@/lib/media-url";
import { sellerSettings } from "@/lib/orders/orders";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { parseOffer } from "@/lib/catalogue";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const row = await productById((await params).id);
  return row ? { title: `${row.product.title} | ${row.seller.name} | Printopia` } : {};
}

/** A product from a supplier's store: price, stock and order. */
export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const [row, s] = await Promise.all([productById(id), getSession()]);
  if (!row || row.seller.suspendedAt || (!row.product.active && s?.org.id !== row.product.orgId)) notFound();
  const { product: p, seller } = row;
  const settings = await sellerSettings(p.orgId);
  const own = s?.org.id === p.orgId;
  return (
    <div className="home-in product-page">
      <p className="crumbs"><Link href={`/companies/${seller.slug}#store`}>{seller.name}</Link> / {p.title}</p>
      <div className="product-grid">
        <div className="product-info">
          {p.photoKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- served from our own /media route
            <img className="product-photo" src={mediaUrl(p.photoKey) ?? undefined} alt="" />
          ) : null}
          <span className="tag">{p.category}</span>
          <h1>{p.title}</h1>
          {p.priceMinor ? <p className="product-from">{p.offer ? "From " : null}<b>{money(p.currency, p.priceMinor)}</b> per {p.unitLabel}{parseOffer(p.offer)?.tiers.some((t) => t.channel === "wholesale") ? <span className="tag">Wholesale prices</span> : null}</p> : null}
          <Link className="product-seller" href={`/companies/${seller.slug}`}><Avatar name={seller.name} kind={seller.kind} src={logoUrl(seller.logoKey)} /><span><b>{seller.name}</b><small className="muted">{seller.location}{seller.verifiedAt ? <> · <BadgeCheck size={13} /> Verified</> : null}</small></span></Link>
          <p className="pre">{p.description}</p>
          {p.stock != null ? <p className={p.stock ? "muted" : "field-error"}>{p.stock ? `${p.stock.toLocaleString("en")} in stock` : "Out of stock"}</p> : null}
        </div>
        <aside className="product-order card padded">
          <h2>Order</h2>
          {own ? <p className="muted">This is your product. <Link href={`/workspace/listings/${p.id}`}>Edit</Link></p> : null}
          {p.priceMinor && (p.stock == null || p.stock > 0) ? (
            <ProductOrderForm productId={p.id} priceMinor={p.priceMinor} currency={p.currency} unitLabel={p.unitLabel} minQty={p.minQty} stock={p.stock}
              offer={parseOffer(p.offer)} deliveryOptions={parseDeliveryOptions(settings?.deliveryOptions)} depositBps={settings?.depositBps ?? 10000} canOrder={!!s && !own} signInHref={`/sign-in?next=/products/${p.id}`} />
          ) : <p className="muted">{p.priceMinor ? "Out of stock." : "No price listed."} <Link href={s ? `/messages?to=${p.orgId}` : "/sign-in"}>Message {seller.name}</Link></p>}
        </aside>
      </div>
    </div>
  );
}
