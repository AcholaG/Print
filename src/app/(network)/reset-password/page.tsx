import Link from "next/link";
import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/forms/AuthForms";
import { tokenValid } from "@/lib/email/account";

export const metadata: Metadata = { title: "Choose a new password | Printopia", robots: { index: false }, referrer: "no-referrer" };
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  if (!(await tokenValid(token, "reset_password"))) return (
    <div className="card padded auth-card"><h1>This link has expired</h1><p>Reset links work for one hour and only once.</p><p><Link className="primary fit" href="/forgot-password">Ask for a new link</Link></p></div>
  );
  return <ResetPasswordForm token={token} />;
}
