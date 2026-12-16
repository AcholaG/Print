import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { SignInForm } from "@/components/forms/AuthForms";
import { getSession } from "@/lib/auth";
import { Notice } from "@/components/ui";
import type { Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Sign in | Print", robots: { index: false } };
export default async function SignInPage({ searchParams }: { searchParams: Search }) {
  if (await getSession()) redirect("/workspace");
  const sp = (await searchParams) as { next?: string; link?: string };
  return <>{sp.link === "expired" ? <Notice tone="warn">That sign-in link has expired or was already used. Open Print again from Industrial Journal, or sign in below.</Notice> : null}<SignInForm next={sp.next} /></>;
}
