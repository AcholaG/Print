import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AcceptTermsForm } from "@/components/forms/AuthForms";
import { requireSignedIn } from "@/lib/auth";
import { TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Accept our terms | Printopia", robots: { index: false } };

/** Signed-in people who haven't accepted the current Terms and Privacy version land here before their workspace. */
export default async function AcceptTermsPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const s = await requireSignedIn();
  if (s.user.mustChangePassword) redirect("/set-password");
  const next = (await searchParams).next ?? "";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : s.user.isAdmin ? "/admin" : "/workspace";
  if (s.user.termsVersion === TERMS_VERSION) redirect(safeNext);
  return <AcceptTermsForm next={safeNext} updated={!!s.user.termsVersion} />;
}
