import Link from "next/link";
import { desc, ilike, or } from "drizzle-orm";
import { db, schema } from "@/db";
import { revokeVerification, setSuspended } from "@/app/actions/moderation";
import { PageHead } from "@/components/workspace/PageHead";
import { ACCOUNT } from "@/lib/accounts";
import { formatDate } from "@/lib/format";
import { currentPlan } from "@/lib/plans";

export default async function AdminOrganizations({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q?.trim().slice(0, 100);
  const o = schema.organizations;
  const rows = await db.select().from(o).where(q ? or(ilike(o.name, `%${q}%`), ilike(o.slug, `%${q}%`)) : undefined).orderBy(desc(o.createdAt)).limit(100);
  return (
    <>
      <PageHead title="Organizations" intro="Suspended organizations are hidden from the network and can’t post, quote or message." />
      <form className="inline-actions" role="search"><input name="q" defaultValue={q} placeholder="Search by name" aria-label="Search organizations" /><button className="secondary">Search</button></form>
      <div className="table-scroll"><table className="ws-table">
        <thead><tr><th scope="col">Organization</th><th scope="col">Type</th><th scope="col">Plan</th><th scope="col">Verified</th><th scope="col">Status</th></tr></thead>
        <tbody>{rows.map((org) => (
          <tr key={org.id}>
            <th scope="row"><Link href={`/companies/${org.slug}`}>{org.name}</Link><br /><span className="muted small">Joined {formatDate(org.createdAt)}{org.source === "industrial_journal" ? " · via Industrial Journal" : ""}</span></th>
            <td>{ACCOUNT[org.kind].short}</td>
            <td>{currentPlan(org).name}{org.planUntil && currentPlan(org).id !== "free" ? <span className="muted small"> to {formatDate(org.planUntil)}</span> : null}</td>
            <td>{org.verifiedAt ? <form action={revokeVerification} className="inline-actions"><span>{formatDate(org.verifiedAt)}</span><input type="hidden" name="orgId" value={org.id} /><button className="secondary small">Revoke</button></form> : "—"}</td>
            <td>{org.suspendedAt
              ? <form action={setSuspended} className="inline-actions"><span className="badge warn">Suspended</span><input type="hidden" name="orgId" value={org.id} /><input type="hidden" name="suspend" value="0" /><button className="secondary small">Lift</button></form>
              : <form action={setSuspended} className="inline-actions"><input type="hidden" name="orgId" value={org.id} /><input type="hidden" name="suspend" value="1" /><input name="reason" placeholder="Reason" aria-label={`Reason to suspend ${org.name}`} maxLength={500} required /><button className="secondary small">Suspend</button></form>}</td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
