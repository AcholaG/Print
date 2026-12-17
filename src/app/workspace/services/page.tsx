import Link from "next/link";
import { setServiceActive } from "@/app/actions/catalog";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { listServices } from "@/lib/catalog/data";
import { TEMPLATES } from "@/lib/catalog/templates";
import { PRINT_CATEGORIES } from "@/lib/categories";
import { TemplatePicker } from "@/components/forms/TemplatePicker";
import { fromLabel } from "@/lib/catalog/pricing";
import { money } from "@/lib/format";

/** A printer's priced services, built on Printopia's service templates. */
export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const s = await requireSession();
  if (s.org.kind !== "printer") return <><PageHead title="Services" /><p className="muted">Priced services are for printing businesses.</p></>;
  const [rows, sp] = await Promise.all([listServices({ orgId: s.org.id, includeHidden: true }), searchParams]);
  const used = new Set(rows.map((r) => r.template.id));
  return (
    <>
      <PageHead title="Services" intro="Set your prices once; clients choose the options, see the price, upload their design and order." />
      {sp.saved ? <Notice>Saved. Clients can now order it from your profile.</Notice> : null}
      {rows.length ? (
        <div className="table-scroll"><table className="ws-table">
          <thead><tr><th scope="col">Service</th><th scope="col">From</th><th scope="col">Design</th><th scope="col">Samples</th><th scope="col">Shown</th><th scope="col"><span className="vh">Actions</span></th></tr></thead>
          <tbody>{rows.map(({ service: x, template: t, fromMinor, fromLabel: per }) => (
            <tr key={x.id}>
              <td><b>{x.title}</b><br /><span className="muted small">{t.name}</span></td>
              <td>{fromMinor != null ? <>{money(x.currency, fromMinor)} <span className="muted small">{per}</span></> : <span className="muted">No prices yet</span>}</td>
              <td>{x.designFeeMinor == null ? "—" : money(x.currency, x.designFeeMinor)}</td>
              <td>{x.sampleFeeMinor == null ? "—" : x.sampleFeeMinor ? money(x.currency, x.sampleFeeMinor) : "Free"}</td>
              <td>{x.active ? "Yes" : "Hidden"}</td>
              <td className="inline-actions"><Link href={`/workspace/services/${x.id}`}>Edit</Link>
                <form action={setServiceActive}><input type="hidden" name="id" value={x.id} /><input type="hidden" name="active" value={x.active ? "0" : "1"} /><button className="text-btn">{x.active ? "Hide" : "Show"}</button></form>
                <Link href={`/services/${x.id}`}>View</Link></td>
            </tr>
          ))}</tbody>
        </table></div>
      ) : null}
      <h2 className="ws-h2">Add a service</h2>
      <p className="muted small">Pick what you sell; each type comes with the right options (sizes, materials, finishes, pages or measurements) and you set your prices.</p>
      <TemplatePicker categories={PRINT_CATEGORIES} items={TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description, category: t.category, per: fromLabel(t), used: used.has(t.id) }))} />
    </>
  );
}
