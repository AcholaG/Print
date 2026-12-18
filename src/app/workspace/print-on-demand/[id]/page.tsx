import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { deletePublication } from "@/app/actions/books";
import { PublicationFileForm } from "@/components/forms/BookForms";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { specLines } from "@/lib/books";
import { comparePrices, publicationFor, publicationOrders } from "@/lib/books-data";
import { formatDate, money } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/orders/orders";

const QUANTITIES = [10, 25, 50, 100, 200, 300, 500, 1000, 2000, 5000];

/** One Print on Demand item: spec, files, prices from every printer offering it, and its orders. */
export default async function PublicationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ qty?: string; saved?: string; uploaded?: string }> }) {
  const s = await requireSession();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const pub = await publicationFor(id, s.org.id);
  if (!pub) notFound();
  const { publication: p, template: t, spec, files } = pub;
  const qty = Math.min(Math.max(Math.floor(Number(sp.qty)) || 100, 1), 1_000_000);
  const [offers, orders] = await Promise.all([comparePrices(p.template, spec, qty), publicationOrders(p.id, s.org.id)]);
  const interior = files.find((f) => f.purpose === "interior"), cover = files.find((f) => f.purpose === "cover");
  const ready = !!interior;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/print-on-demand">Print on Demand</Link> / {p.title}</p>
      <PageHead title={p.title} intro={[p.contributors ? `Publisher: ${p.contributors}` : "", p.edition].filter(Boolean).join(" · ") || t.name} action={<Link className="btn" href={`/workspace/print-on-demand/${p.id}/edit`}>Edit</Link>} />
      {sp.saved ? <Notice>Saved.</Notice> : null}
      {sp.uploaded ? <Notice>{sp.uploaded === "cover" ? "Cover" : "Interior"} uploaded.</Notice> : null}
      <div className="book-grid">
        <section className="ws-panel">
          <h2>{t.name}</h2>
          <ul className="spec-list">{specLines(t, spec).map((l) => <li key={l}>{l}</li>)}</ul>
          {p.description ? <p className="pre small">{p.description}</p> : null}
        </section>
        <section className="ws-panel">
          <h2>Print files</h2>
          <p>{interior ? <>Interior: <a href={`/workspace/print-on-demand/files/${interior.id}`}>{interior.filename}</a> <span className="muted small">({Math.ceil(interior.sizeBytes / 1024).toLocaleString("en")} KB, {formatDate(interior.createdAt)})</span></> : <span className="field-error">No interior file yet: needed before ordering.</span>}</p>
          <PublicationFileForm publicationId={p.id} purpose="interior" current={interior?.filename ?? null} />
          <p>{cover ? <>Cover: <a href={`/workspace/print-on-demand/files/${cover.id}`}>{cover.filename}</a> <span className="muted small">({formatDate(cover.createdAt)})</span></> : <span className="muted">No cover file yet{spec.choices.cover?.startsWith("self-cover") ? " (not needed for a self cover)" : ""}.</span>}</p>
          <PublicationFileForm publicationId={p.id} purpose="cover" current={cover?.filename ?? null} />
          <p className="muted small">Replacing a file doesn’t change orders already placed: they keep the file they were placed with.</p>
        </section>
      </div>

      <section className="ws-panel">
        <h2>Compare printers</h2>
        <form className="qty-pick" method="get">
          <label>Copies <select name="qty" defaultValue={String(qty)}>{[...new Set([...QUANTITIES, qty])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n.toLocaleString("en")}</option>)}</select></label>
          <button className="secondary fit">Update prices</button>
        </form>
        {offers.length ? (
          <div className="table-scroll"><table className="ws-table">
            <thead><tr><th scope="col">Printer</th><th scope="col">{qty.toLocaleString("en")} copies</th><th scope="col">Per copy</th><th scope="col">Proof copy</th><th scope="col">Turnaround</th><th scope="col"><span className="vh">Order</span></th></tr></thead>
            <tbody>{offers.map((o) => (
              <tr key={o.service.id}>
                <td><Link href={`/companies/${o.seller.slug}`}><b>{o.seller.name}</b></Link>{o.seller.verifiedAt ? <> <BadgeCheck size={13} aria-label="Verified" /></> : null}<br /><span className="muted small">{o.seller.location}</span></td>
                <td>{o.total != null ? <b>{money(o.service.currency, o.total)}</b> : <span className="muted small">{o.problem}</span>}</td>
                <td>{o.total != null ? money(o.service.currency, Math.round(o.total / qty)) : "—"}</td>
                <td>{o.proof != null ? money(o.service.currency, o.proof) : <span className="muted small">Not offered</span>}</td>
                <td>{o.service.leadTimeDays} working day{o.service.leadTimeDays === 1 ? "" : "s"}</td>
                <td><div className="row-actions">
                  {ready && o.proof != null ? <Link className="secondary fit" href={`/workspace/print-on-demand/${p.id}/order?service=${o.service.id}&proof=1`}>Order proof</Link> : null}
                  {ready && o.total != null ? <Link className="primary fit" href={`/workspace/print-on-demand/${p.id}/order?service=${o.service.id}&qty=${qty}`}>Order {qty.toLocaleString("en")}</Link> : null}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="muted">No printer offers {t.name.toLowerCase()} with online prices yet. <Link href="/workspace/requests/new">Post a print job</Link> to get quotes instead.</p>}
        {!ready && offers.length ? <p className="muted small">Upload the interior file to order.</p> : null}
        <p className="muted small">Prices are each printer’s own, calculated from their price list for your specification. Delivery is chosen when you order.</p>
      </section>

      {orders.length ? (
        <section className="ws-panel">
          <h2>Orders</h2>
          <ul className="ws-list">{orders.map((o) => <li key={o.id}><Link href={`/workspace/orders/${o.id}`}><b>#{o.number}</b> {o.title}</Link><span className="muted">{o.seller} · {STATUS_LABEL[o.status]} · {money(o.currency, o.totalMinor)} · {formatDate(o.createdAt)}</span></li>)}</ul>
        </section>
      ) : null}

      <form action={deletePublication} className="danger-zone">
        <input type="hidden" name="id" value={p.id} />
        <button className="link danger">Delete this item</button>
        <span className="muted small"> Orders already placed keep their files.</span>
      </form>
    </>
  );
}
