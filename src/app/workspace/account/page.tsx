import Link from "next/link";
import { eq } from "drizzle-orm";
import { formatDate } from "@/lib/format";
import { db, schema } from "@/db";
import { AccountForm, PasswordForm, ResendVerification } from "@/components/forms/AuthForms";
import { PageHead } from "@/components/workspace/PageHead";
import { emailConfirmationRequired, requireSession } from "@/lib/auth";

export default async function AccountPage() {
  const s = await requireSession();
  const [u] = await db.select({ notifications: schema.users.emailNotifications, termsVersion: schema.users.termsVersion, termsAcceptedAt: schema.users.termsAcceptedAt }).from(schema.users).where(eq(schema.users.id, s.user.id)).limit(1);
  return (
    <>
      <PageHead title="Account" intro={`Signed in as ${s.user.email}`} />
      <section className="ws-panel">
        <h2>Email address</h2>
        {s.user.emailVerifiedAt ? <p>{s.user.email} is confirmed.</p> : <><p>{s.user.email} is not confirmed yet.{emailConfirmationRequired() ? " You need a confirmed address to post, quote and message." : " Confirmation isn't required while email sending is being set up; you'll get notifications once it is confirmed."}</p><ResendVerification /></>}
      </section>
      <AccountForm name={s.user.name} notifications={u?.notifications ?? true} />
      <PasswordForm />
      {u?.termsAcceptedAt ? <p className="muted small">You accepted the <Link href="/terms">Terms of use</Link> and <Link href="/privacy">Privacy policy</Link> (version {u.termsVersion}) on {formatDate(u.termsAcceptedAt)}.</p> : null}
    </>
  );
}
