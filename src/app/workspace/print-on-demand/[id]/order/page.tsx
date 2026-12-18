import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicationOrderForm } from "@/components/forms/BookForms";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { proofPricing, selectionFor, specLines } from "@/lib/books";
import { publicationFor } from "@/lib/books-data";
import { serviceById } from "@/lib/catalog/data";
import { priceOf, PriceError } from "@/lib/catalog/pricing";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { sellerSettings } from "@/lib/orders/orders";

/** Confirm a proof copy or print run of a Print on Demand item from one printer. */
export default async function PublicationOrderPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ service?: string; qty?: string; proof?: string }> }) {
  const s = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [pub, svc] = await Promise.all([publicationFor(id, s.org.id), serviceById(sp.service ?? "")]);
  if (!pub || !svc || !svc.service.active || svc.sellerSuspended || svc.service.template !== pub.publication.template) notFound();
  const proof = sp.proof === "1";
  const qty = proof ? 1 : Math.max(Math.floor(Number(sp.qty)) || 0, 0);
  let total: number | null = null, problem = "";
  if (proof && svc.service.sampleFeeMinor == null) problem = "This printer doesn’t print single proof copies.";
  else try { total = priceOf(svc.template, proof ? proofPricing(svc.pricing) : svc.pricing, selectionFor(pub.spec, qty)).totalMinor; } catch (e) { if (!(e instanceof PriceError)) throw e; problem = e.message; }
  const settings = await sellerSettings(svc.service.orgId);
  const p = pub.publication;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/print-on-demand">Print on Demand</Link> / <Link href={`/workspace/print-on-demand/${p.id}`}>{p.title}</Link> / Order</p>
      <PageHead title={proof ? "Order a proof copy" : `Order ${qty.toLocaleString("en")} copies`} intro={`${svc.seller.name} · ${svc.service.title} · about ${svc.service.leadTimeDays} working days`} />
      <div className="book-grid">
        <section className="ws-panel">
          <h2>{p.title}</h2>
          <ul className="spec-list">{specLines(pub.template, pub.spec).map((l) => <li key={l}>{l}</li>)}</ul>
          <p className="small">Files sent with the order: {pub.files.map((f) => `${f.purpose} (${f.filename})`).join(", ") || <span className="field-error">none: upload the interior first</span>}</p>
          {proof ? <p className="muted small">A proof copy is one printed copy for you to check layout, colour, paper and binding before a run.</p> : null}
        </section>
        <section className="ws-panel">
          {total != null && pub.files.some((f) => f.purpose === "interior") ? (
            <PublicationOrderForm publicationId={p.id} serviceId={svc.service.id} quantity={qty} proof={proof} totalMinor={total} currency={svc.service.currency}
              depositBps={settings?.depositBps ?? 10000} sampleFeeMinor={svc.service.sampleFeeMinor} deliveryOptions={parseDeliveryOptions(settings?.deliveryOptions)} />
          ) : <p className="field-error">{problem || "Upload the interior file before ordering."} <Link href={`/workspace/print-on-demand/${p.id}`}>Back</Link></p>}
        </section>
      </div>
    </>
  );
}
