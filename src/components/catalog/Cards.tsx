import Link from "next/link";
import { BadgeCheck, Clock, Package, Printer } from "lucide-react";
import type { ServiceRow } from "@/lib/catalog/data";
import { money } from "@/lib/format";
import { mediaUrl } from "@/lib/media-url";

/** A printer's priced service, like a product card: photo, name, printer, "from" price, turnaround. */
export function ServiceCard({ row, showSeller = true }: { row: ServiceRow; showSeller?: boolean }) {
  const { service: x, template: t, seller, fromMinor, fromLabel } = row;
  return (
    <Link className="buy-card" href={`/services/${x.id}`}>
      <div className="buy-card-img">
        {x.photoKey
          // eslint-disable-next-line @next/next/no-img-element -- served from our own /media route
          ? <img src={mediaUrl(x.photoKey) ?? undefined} alt="" loading="lazy" />
          // eslint-disable-next-line @next/next/no-img-element -- category picture from /public
          : ["packaging", "labels", "books", "signage", "commercial", "textiles"].includes(t.category) ? <img src={`/print/${t.category}.webp`} alt="" loading="lazy" /> : <Printer size={40} />}
      </div>
      <b className="buy-card-title">{x.title}</b>
      {showSeller ? <span className="buy-card-seller">{seller.name}{seller.verifiedAt ? <BadgeCheck size={13} aria-label="Verified" /> : null} · {seller.location.split(",")[0]}</span> : null}
      <span className="buy-card-price">{fromMinor != null ? <>From <b>{money(x.currency, fromMinor)}</b> <small>{fromLabel}</small></> : <small>Price on request</small>}</span>
      <span className="buy-card-meta"><Clock size={12} /> {x.leadTimeDays} day{x.leadTimeDays === 1 ? "" : "s"}{x.designFeeMinor != null ? " · design available" : ""}{x.sampleFeeMinor != null ? " · samples" : ""}</span>
      <span className="buy-card-cta">Price and order</span>
    </Link>
  );
}

type ProductRow = { product: { id: string; title: string; category: string; priceMinor: number | null; currency: string; unitLabel: string; stock: number | null; photoKey: string | null; offer?: unknown }; seller: { name: string; location: string; verifiedAt: Date | null } };

/** A store product: photo, name, supplier, price per unit and stock. */
export function ProductCard({ row, showSeller = true }: { row: ProductRow; showSeller?: boolean }) {
  const { product: p, seller } = row;
  return (
    <Link className="buy-card" href={`/products/${p.id}`}>
      <div className="buy-card-img">
        {p.photoKey
          // eslint-disable-next-line @next/next/no-img-element -- served from our own /media route
          ? <img src={mediaUrl(p.photoKey) ?? undefined} alt="" loading="lazy" />
          : <Package size={40} />}
      </div>
      <b className="buy-card-title">{p.title}</b>
      {showSeller ? <span className="buy-card-seller">{seller.name}{seller.verifiedAt ? <BadgeCheck size={13} aria-label="Verified" /> : null} · {seller.location.split(",")[0]}</span> : <span className="buy-card-seller">{p.category}</span>}
      <span className="buy-card-price">{p.priceMinor ? <>{p.offer ? <small>From </small> : null}<b>{money(p.currency, p.priceMinor)}</b> <small>per {p.unitLabel}</small></> : <small>Price on request</small>}</span>
      {p.stock != null ? <span className="buy-card-meta">{p.stock ? `${p.stock.toLocaleString("en")} in stock` : "Out of stock"}</span> : null}
      <span className="buy-card-cta">{p.priceMinor ? "Order" : "View"}</span>
    </Link>
  );
}
