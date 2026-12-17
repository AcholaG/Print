import type { ReactNode } from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import type { ProductOffer } from "@/lib/catalogue";
import { money } from "@/lib/format";
import { mediaUrl } from "@/lib/media-url";

export function ProductCard({ product, supplier, action }: {
  product: { title: string; category: string; description: string; offer: ProductOffer | null; photoKey: string | null };
  supplier?: ReactNode;
  action?: ReactNode;
}) {
  const { offer } = product;
  const src = mediaUrl(product.photoKey);
  const tiers = offer?.tiers.slice().sort((a, b) =>
    a.channel.localeCompare(b.channel) || a.size.localeCompare(b.size) || a.grade.localeCompare(b.grade) || a.minQuantity - b.minQuantity);
  return (
    <article className="card product">
      {src ? <Image className="product-photo" src={src} alt="" width={480} height={300} unoptimized /> : <div className="product-icon"><Package size={34} /></div>}
      <span className="tag">{product.category}</span>
      <h3>{product.title}</h3>
      {supplier ? <p className="muted">{supplier}</p> : null}
      <p>{product.description}</p>
      {offer && tiers?.length ? (
        <div className="table-wrap">
          <table className="op-table">
            <caption className="sr-only">Price tiers for {product.title}</caption>
            <thead><tr><th scope="col">Price tier</th><th scope="col">Min. qty.</th><th scope="col">Per {offer.unit}</th></tr></thead>
            <tbody>{tiers.map((tier, index) => (
              <tr key={index}>
                <td>{tier.channel === "retail" ? "Retail" : "Wholesale"}{tier.size || tier.grade ? <small>{[tier.size, tier.grade].filter(Boolean).join(" · ")}</small> : null}</td>
                <td>{tier.minQuantity.toLocaleString("en")}</td>
                <td>{money(offer.currency, tier.unitPriceMinor)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : offer ? <p className="muted">Price on request</p> : null}
      {offer?.delivery ? (
        <p className="small"><b>Delivery</b> · {offer.delivery.area} · {offer.delivery.feeMinor === null ? "Ask for a delivery quote" : offer.delivery.feeMinor === 0 ? "Free delivery" : money(offer.currency, offer.delivery.feeMinor)}
          {offer.delivery.terms ? <><br />{offer.delivery.terms}</> : null}</p>
      ) : null}
      {action}
    </article>
  );
}
