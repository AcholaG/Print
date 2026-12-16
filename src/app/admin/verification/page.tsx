import Link from "next/link";
import { desc, eq, ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { decideVerification } from "@/app/actions/moderation";
import { PageHead } from "@/components/workspace/PageHead";
import { ACCOUNT } from "@/lib/accounts";
import { formatDate } from "@/lib/format";

const v = schema.verificationRequests;
const o = schema.organizations;

export default async function AdminVerification() {
  const cols = { r: v, org: { name: o.name, slug: o.slug, kind: o.kind, location: o.location, website: o.website }, file: { id: schema.privateFiles.id, name: schema.privateFiles.filename, size: schema.privateFiles.sizeBytes } };
  const [pending, decided] = await Promise.all([
    db.select(cols).from(v).innerJoin(o, eq(o.id, v.orgId)).leftJoin(schema.privateFiles, eq(schema.privateFiles.id, v.documentId)).where(eq(v.status, "pending")).orderBy(v.createdAt),
    db.select(cols).from(v).innerJoin(o, eq(o.id, v.orgId)).leftJoin(schema.privateFiles, eq(schema.privateFiles.id, v.documentId)).where(ne(v.status, "pending")).orderBy(desc(v.decidedAt)).limit(20),
  ]);
  return (
    <>
      <PageHead title="Verification" intro="Check the registration number (and tax PIN if given) against the document and the official register before approving. Approval shows “Business verified by Printopia” on the profile." />
      {pending.length ? pending.map(({ r, org, file }) => (
        <article className="ws-panel" key={r.id}>
          <h2><Link href={`/companies/${org.slug}`}>{org.name}</Link> <span className="muted">· {ACCOUNT[org.kind].label} · {org.location}</span></h2>
          <dl className="ws-dl">
            <dt>Registration number</dt><dd>{r.registrationNumber}</dd>
            <dt>Tax PIN</dt><dd>{r.taxPin ?? "—"}</dd>
            <dt>Website</dt><dd>{org.website ?? "—"}</dd>
            <dt>Document</dt><dd>{file ? <a href={`/admin/files/${file.id}`}>{file.name}</a> : "—"} {file ? <span className="muted small">({Math.round(file.size / 1024)} KB)</span> : null}</dd>
            <dt>Note</dt><dd className="pre">{r.note || "—"}</dd>
            <dt>Sent</dt><dd>{formatDate(r.createdAt)}</dd>
          </dl>
          <form action={decideVerification} className="form">
            <input type="hidden" name="id" value={r.id} />
            <label className="field"><span>Note to the business (say what to fix when not approving)</span><input name="note" maxLength={1000} /></label>
            <div className="inline-actions"><button className="primary" name="decision" value="approve">Approve</button><button className="secondary" name="decision" value="reject">Don’t approve</button></div>
          </form>
        </article>
      )) : <p className="muted">No requests waiting.</p>}
      {decided.length ? (
        <section className="ws-panel"><h2>Recent decisions</h2>
          <ul className="ws-list">{decided.map(({ r, org }) => <li key={r.id}><Link href={`/companies/${org.slug}`}>{org.name}</Link><span className="muted">{r.status === "approved" ? "Approved" : "Not approved"} · {r.decidedAt ? formatDate(r.decidedAt) : ""}{r.decisionNote ? ` · ${r.decisionNote}` : ""}</span></li>)}</ul>
        </section>
      ) : null}
    </>
  );
}
