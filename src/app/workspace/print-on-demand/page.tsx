import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { BOOK_TEMPLATES } from "@/lib/books";
import { listPublications } from "@/lib/books-data";
import { formatDate } from "@/lib/format";

/** Print on Demand: books, booklets, magazines, catalogues, brochures and other page-based prints, ready to price and reorder. */
export default async function PrintOnDemandPage() {
  const s = await requireSession();
  const rows = await listPublications(s.org.id);
  return (
    <>
      <PageHead title="Print on Demand" intro="Set up each book, booklet, magazine, catalogue or brochure once: size, pages, paper, cover, binding and print files. Then compare prices from printers, order a proof copy, and print the quantity you need, whenever you need it." action={<Link className="btn" href="/workspace/print-on-demand/new">Add an item</Link>} />
      {rows.length ? (
        <div className="table-scroll"><table className="ws-table">
          <thead><tr><th scope="col">Item</th><th scope="col">Type</th><th scope="col">Files</th><th scope="col">Updated</th></tr></thead>
          <tbody>{rows.map(({ publication: p, template: t, files }) => (
            <tr key={p.id}>
              <td><Link href={`/workspace/print-on-demand/${p.id}`}><b>{p.title}</b></Link>{p.contributors ? <><br /><span className="muted small">{p.contributors}</span></> : null}</td>
              <td>{t?.name ?? p.template}</td>
              <td>{files.includes("interior") ? "Interior" : <span className="muted">No interior</span>}{files.includes("cover") ? " · Cover" : ""}</td>
              <td>{formatDate(p.updatedAt)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : (
        <section className="ws-panel">
          <h2>Set up your first item</h2>
          <ol className="steps-list">
            <li><b>Add an item.</b> Choose what it is and its print specification: size, pages, paper, cover, binding, colour.</li>
            <li><b>Upload your files.</b> The interior as one PDF of all inside pages, and the cover as a separate file.</li>
            <li><b>Compare printers.</b> See prices from every printer offering that product, for the quantity you need.</li>
            <li><b>Order a proof copy,</b> check it, then order the print run. Reorder any time.</li>
          </ol>
          <p className="muted small">Works for: {BOOK_TEMPLATES.map((t) => t.name.toLowerCase()).join(", ")}.</p>
          <Link className="btn" href="/workspace/print-on-demand/new">Add an item</Link>
        </section>
      )}
    </>
  );
}
