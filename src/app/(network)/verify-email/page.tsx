import Link from "next/link";
import type { Metadata } from "next";
import { verifyEmail } from "@/app/actions/auth";
import { Submit } from "@/components/forms/Form";

export const metadata: Metadata = { title: "Confirm your email | Printopia", robots: { index: false }, referrer: "no-referrer" };

/** A button, not an automatic GET: link scanners in mail systems open links and must not use the token. */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string; invalid?: string }> }) {
  const sp = await searchParams;
  if (sp.done) return <div className="card padded auth-card"><h1>Email confirmed</h1><p>Thank you. You can now post, quote and receive notifications.</p><p><Link className="primary fit" href="/workspace">Go to your workspace</Link></p></div>;
  if (sp.invalid || !sp.token) return <div className="card padded auth-card"><h1>This link has expired</h1><p>Confirmation links work for three days and only once. Sign in and open Account to send a new one.</p><p><Link className="primary fit" href="/workspace/account">Account</Link></p></div>;
  return (
    <form action={verifyEmail} className="form card padded auth-card">
      <h1>Confirm your email address</h1>
      <input type="hidden" name="token" value={sp.token} />
      <Submit>Confirm my email</Submit>
    </form>
  );
}
