import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { dismissReport, setHidden, setSuspended } from "@/app/actions/moderation";
import { PageHead } from "@/components/workspace/PageHead";
import { formatDate } from "@/lib/format";

type Item = { title: string; href: string; hidden: boolean; orgId?: string; suspended?: boolean };

/** Open reports with what they point at, loaded in one query per item type. */
export default async function AdminReports() {
  const reports = await db.select({ r: schema.reports, by: schema.users.email }).from(schema.reports)
    .leftJoin(schema.users, eq(schema.users.id, schema.reports.reporterUserId))
    .where(eq(schema.reports.status, "open")).orderBy(desc(schema.reports.createdAt)).limit(100);
  const ids = (t: string) => [...new Set(reports.filter((x) => x.r.itemType === t).map((x) => x.r.itemId))];
  const items = new Map<string, Item>();
  const o = schema.organizations;
  const [posts, ops, reviews, orgs] = await Promise.all([
    ids("post").length ? db.select({ id: schema.posts.id, body: schema.posts.body, hidden: schema.posts.hiddenAt, slug: o.slug, name: o.name }).from(schema.posts).innerJoin(o, eq(o.id, schema.posts.orgId)).where(inArray(schema.posts.id, ids("post"))) : [],
    ids("opportunity").length ? db.select({ id: schema.opportunities.id, title: schema.opportunities.title, hidden: schema.opportunities.hiddenAt }).from(schema.opportunities).where(inArray(schema.opportunities.id, ids("opportunity"))) : [],
    ids("review").length ? db.select({ id: schema.reviews.id, body: schema.reviews.body, rating: schema.reviews.rating, hidden: schema.reviews.hiddenAt, slug: o.slug }).from(schema.reviews).innerJoin(o, eq(o.id, schema.reviews.revieweeOrgId)).where(inArray(schema.reviews.id, ids("review"))) : [],
    ids("organization").length ? db.select({ id: o.id, name: o.name, slug: o.slug, suspended: o.suspendedAt }).from(o).where(inArray(o.id, ids("organization"))) : [],
  ]);
  for (const p of posts) items.set(p.id, { title: `${p.name}: ${p.body.slice(0, 140)}`, href: `/companies/${p.slug}`, hidden: !!p.hidden });
  for (const p of ops) items.set(p.id, { title: p.title, href: `/opportunities/${p.id}`, hidden: !!p.hidden });
  for (const p of reviews) items.set(p.id, { title: `${p.rating}★ ${p.body.slice(0, 140)}`, href: `/companies/${p.slug}`, hidden: !!p.hidden });
  for (const p of orgs) items.set(p.id, { title: p.name, href: `/companies/${p.slug}`, hidden: false, orgId: p.id, suspended: !!p.suspended });

  return (
    <>
      <PageHead title="Reports" intro="Hide content that breaks the rules; suspend an organization for fraud or repeated abuse. Dismiss reports that need no action." />
      {reports.length ? (
        <div className="table-scroll"><table className="ws-table">
          <thead><tr><th scope="col">Reported</th><th scope="col">Reason</th><th scope="col">By</th><th scope="col">Actions</th></tr></thead>
          <tbody>{reports.map(({ r, by }) => {
            const it = items.get(r.itemId);
            return (
              <tr key={r.id}>
                <th scope="row"><span className="ws-tag">{r.itemType}</span> {it ? <Link href={it.href}>{it.title}</Link> : <span className="muted">Deleted</span>}{it?.hidden ? <span className="muted small"> (hidden)</span> : null}</th>
                <td className="pre small">{r.reason}</td>
                <td className="small">{by ?? "—"}<br /><span className="muted">{formatDate(r.createdAt)}</span></td>
                <td><div className="inline-actions">
                  {it && r.itemType !== "organization" ? <form action={setHidden}><input type="hidden" name="itemType" value={r.itemType} /><input type="hidden" name="itemId" value={r.itemId} /><input type="hidden" name="hide" value="1" /><button className="primary small">Hide</button></form> : null}
                  {it?.orgId && !it.suspended ? <form action={setSuspended}><input type="hidden" name="orgId" value={it.orgId} /><input type="hidden" name="suspend" value="1" /><input type="hidden" name="reason" value={r.reason} /><button className="primary small">Suspend</button></form> : null}
                  <form action={dismissReport}><input type="hidden" name="id" value={r.id} /><button className="secondary small">Dismiss</button></form>
                </div></td>
              </tr>
            );
          })}</tbody>
        </table></div>
      ) : <p className="muted">No open reports.</p>}
    </>
  );
}
