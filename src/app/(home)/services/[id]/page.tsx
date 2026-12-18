import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { BadgeCheck, Clock } from "lucide-react";
import { ServiceOrderForm } from "@/components/forms/OrderBuilder";
import { Avatar } from "@/components/ui";
import { getSession } from "@/lib/auth";
import { serviceById } from "@/lib/catalog/data";
import { money } from "@/lib/format";
import { logoUrl, mediaUrl } from "@/lib/media-url";
import { sellerSettings } from "@/lib/orders/orders";
import { parseDeliveryOptions } from "@/lib/orders/delivery";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const row = await serviceById((await params).id);
  return row ? { title: `${row.service.title} by ${row.seller.name} | Printopia`, description: `${row.template.description}${row.fromMinor != null ? ` From ${money(row.service.currency, row.fromMinor)} ${row.fromLabel}.` : ""}` } : {};
}

/** A printer's service: choose options, see the price, upload a design or ask for one, and order. */
export default async function ServicePage({ params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  const [row, s] = await Promise.all([serviceById(id), getSession()]);
  if (!row || row.sellerSuspended || (!row.service.active && s?.org.id !== row.service.orgId)) notFound();
  const { service: x, template: t, pricing, seller } = row;
  const settings = await sellerSettings(x.orgId);
  const own = s?.org.id === x.orgId;
  return (
    <div className="home-in product-page">
      <p className="crumbs"><Link href={`/companies?tab=printer&cat=${t.category}`}>Printing services</Link> / {x.title}</p>
      <div className="product-grid">
        <div className="product-info">
          {x.photoKey ? (
            // eslint-disable-next-line @next/next/no-img-element -- served from our own /media route
            <img className="product-photo" src={mediaUrl(x.photoKey) ?? undefined} alt="" />
          ) : null}
          <h1>{x.title}</h1>
          {row.fromMinor != null ? <p className="product-from">From <b>{money(x.currency, row.fromMinor)}</b> {row.fromLabel}</p> : null}
          <Link className="product-seller" href={`/companies/${seller.slug}`}><Avatar name={seller.name} kind="printer" src={logoUrl(seller.logoKey)} /><span><b>{seller.name}</b><small className="muted">{seller.location}{seller.verifiedAt ? " · " : ""}{seller.verifiedAt ? <><BadgeCheck size={13} /> Verified</> : null}</small></span></Link>
          <p className="muted"><Clock size={14} /> Usually ready in {x.leadTimeDays} working day{x.leadTimeDays === 1 ? "" : "s"} after approval</p>
          <p className="pre">{x.description || t.description}</p>
          {t.requirements ? <p className="small muted">{t.requirements}</p> : null}
          <ol className="product-steps">
            <li>Choose your options and quantity; the price updates as you go.</li>
            <li>Upload your design{x.designFeeMinor != null ? ", or ask the printer to design it" : ""}.</li>
            {x.sampleFeeMinor != null ? <li>Optionally ask for a sample and approve it before production.</li> : null}
            <li>Pay {settings && settings.depositBps < 10000 ? `a ${settings.depositBps / 100}% deposit now and the balance before collection` : "when you order"}. Track progress in your workspace.</li>
          </ol>
        </div>
        <aside className="product-order card padded">
          <h2>Price and order</h2>
          {own ? <p className="muted">This is your service. <Link href={`/workspace/services/${x.id}`}>Edit prices</Link></p> : null}
          <ServiceOrderForm serviceId={x.id} template={t} pricing={pricing} currency={x.currency} designFeeMinor={x.designFeeMinor} sampleFeeMinor={x.sampleFeeMinor}
            deliveryOptions={parseDeliveryOptions(settings?.deliveryOptions)} depositBps={settings?.depositBps ?? 10000} canOrder={!!s && !own} signInHref={`/sign-in?next=/services/${x.id}`} />
        </aside>
      </div>
    </div>
  );
}
