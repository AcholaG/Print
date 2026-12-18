import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PasswordForm } from "@/components/forms/AuthForms";
import { requireSignedIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose your password | Printopia", robots: { index: false } };

/** Accounts created with a temporary password land here after signing in, and can't go elsewhere until it's changed. */
export default async function SetPasswordPage() {
  const s = await requireSignedIn();
  if (!s.user.mustChangePassword) redirect("/workspace");
  return (
    <div className="card padded auth-card">
      <h1>Choose your own password</h1>
      <p className="muted">Your account was set up with a temporary password. Enter it once more, then choose a new one that only you know.</p>
      <PasswordForm first />
    </div>
  );
}
