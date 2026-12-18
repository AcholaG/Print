import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { VerificationForm } from "@/components/forms/VerificationForm";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { formatDate } from "@/lib/format";

const STATUS = { pending: "Waiting for review", approved: "Approved", rejected: "Not approved" } as const;

export default async function VerificationPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const s = await requireSession();
  const sp = await searchParams;
  if (s.org.kind === "individual") return <><PageHead title="Verification" /><p className="muted">Verification is for businesses and organizations.</p></>;
  const history = await db.select().from(schema.verificationRequests).where(eq(schema.verificationRequests.orgId, s.org.id)).orderBy(desc(schema.verificationRequests.createdAt)).limit(10);
  const pending = history.some((h) => h.status === "pending");
  return (
    <>
      <PageHead title="Verification" intro="Printopia staff check your registration details against your document. Verified businesses show “Business verified by Printopia” on their profile. It confirms the business is registered; it isn’t a guarantee of quality." />
      {sp.sent ? <Notice>Sent. We’ll email you when it has been reviewed.</Notice> : null}
      {s.org.verifiedAt ? <section className="ws-panel"><h2>Verified</h2><p>{s.org.name} was verified on {formatDate(s.org.verifiedAt)}.</p></section>
        : pending ? <section className="ws-panel"><h2>Under review</h2><p>Your request is waiting for review.</p></section>
        : s.role === "member" ? <p className="muted">Ask an owner or admin to request verification.</p>
        : <VerificationForm />}
      {history.length ? (
        <section className="ws-panel">
          <h2>Requests</h2>
          <ul className="ws-list">{history.map((h) => <li key={h.id}><span>{formatDate(h.createdAt)} · {h.registrationNumber}</span><span className="muted">{STATUS[h.status]}{h.decisionNote ? ` · ${h.decisionNote}` : ""}</span></li>)}</ul>
        </section>
      ) : null}
    </>
  );
}
