import Link from "next/link";
import { PageHead } from "@/components/workspace/PageHead";
import { Reputation } from "@/components/ui";
import { toggleShortlist } from "@/app/actions/procurement";
import { requireSession } from "@/lib/auth";
import { categoryLabels } from "@/lib/categories";
import { canShortlist, shortlistOf } from "@/lib/data/shortlists";

/** A corporate client's shortlist: preferred printers and suppliers it can invite to invite-only tenders. */
export default async function ShortlistPage() {
  const s = await requireSession();
  if (!canShortlist(s.org.kind)) return <><PageHead title="Shortlist" /><p className="muted">Shortlists are for corporate clients.</p></>;
  const rows = await shortlistOf(s.org.id);
  return (
    <>
      <PageHead title="Shortlist" intro="Printers and suppliers you prefer or have prequalified. Invite them to invite-only tenders. Only your organization sees this list."
        action={<Link className="btn" href="/workspace/requests/new?kind=tender">New tender</Link>} />
      {rows.length ? (
        <ul className="ws-list shortlist">{rows.map(({ org, ...rep }) => (
          <li key={org.id}>
            <span className="grow">
              <Link href={`/companies/${org.slug}`}><b>{org.name}</b></Link>
              <span className="muted small"> · {org.location.split(",")[0]}{org.verifiedAt ? " · Verified" : ""}{org.categories.length ? ` · ${categoryLabels(org.categories).slice(0, 3).join(", ")}` : ""}</span>
              <Reputation {...rep} compact />
            </span>
            <form action={toggleShortlist}><input type="hidden" name="orgId" value={org.id} /><input type="hidden" name="remove" value="1" /><input type="hidden" name="back" value="/workspace/shortlist" /><button className="text-btn danger">Remove</button></form>
          </li>
        ))}</ul>
      ) : (
        <section className="ws-panel">
          <p>Your shortlist is empty.</p>
          <p className="muted">Open a printer’s or supplier’s profile and choose <b>Add to shortlist</b>. Then, when you post a tender, choose <b>Invite only</b> and pick who can see it and bid.</p>
          <p><Link className="btn" href="/companies?tab=printer">Find printing businesses</Link> <Link className="secondary" href="/companies?tab=supplier">Find suppliers</Link></p>
        </section>
      )}
    </>
  );
}
