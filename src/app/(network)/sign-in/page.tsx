import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { SignInForm } from "@/components/forms/AuthForms";
import { getSession } from "@/lib/auth";
import type { Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Sign in | Print", robots: { index: false } };
export default async function SignInPage({ searchParams }: { searchParams: Search }) {
  if (await getSession()) redirect("/workspace");
  return <SignInForm next={(await searchParams).next} />;
}
