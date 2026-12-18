import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { SignUpForm } from "@/components/forms/AuthForms";
import { getSession } from "@/lib/auth";
import type { Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Join Printopia", description: "Create an account as a printing business, supplier or client." };
export default async function SignUpPage({ searchParams }: { searchParams: Search }) {
  if (await getSession()) redirect("/workspace");
  const { type, intent } = await searchParams;
  return <SignUpForm initialType={type} intent={intent === "quote" ? intent : undefined} />;
}
