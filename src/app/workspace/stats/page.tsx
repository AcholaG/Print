import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { statsFor } from "@/lib/data/stats";
import { formatDate } from "@/lib/format";
import { currentPlan } from "@/lib/plans";

export default async function StatsPage() {
  const s = await requireSession();
  if (!currentPlan(s.org).stats) return (
    <><PageHead title="Statistics" /><section className="ws-panel"><p>Profile statistics (views, enquiries, quotations and wins over the last 30 days) come with a paid plan.</p><p><Link className="btn" href="/workspace/plan">See plans</Link></p></section></>
  );
  const st = await statsFor(s.org.id);
  const max = Math.max(1, ...st.days.map((d) => d.views));
  const tiles = [
    { label: "Profile views", value: st.views, sub: "by people outside your team" },
    { label: "Messages received", value: st.messages, sub: "new enquiries" },
    { label: "Quotations sent", value: st.quotes, sub: `${st.won} won` },
    { label: "Post reactions", value: st.reactions, sub: `${st.saves} saves` },
  ];
  return (
    <>
      <PageHead title="Statistics" intro="The last 30 days. Counts from Printopia’s own records; nothing is estimated." />
      <ul className="ws-kpis">{tiles.map((k) => <li key={k.label}><div><span className="ws-kpi-label">{k.label}</span><b>{k.value}</b><span className="ws-kpi-sub">{k.sub}</span></div></li>)}</ul>
      <section className="ws-panel">
        <h2>Profile views by day</h2>
        {st.days.length ? (
          <table className="ws-table">
            <thead><tr><th scope="col">Day</th><th scope="col">Views</th></tr></thead>
            <tbody>{st.days.map((d) => <tr key={d.day}><th scope="row">{formatDate(d.day)}</th><td><span className="bar" style={{ width: `${(d.views / max) * 100}%` }} aria-hidden="true" /> {d.views}</td></tr>)}</tbody>
          </table>
        ) : <p className="muted">No views recorded yet.</p>}
      </section>
    </>
  );
}
