import Link from "next/link";
import { PublicationForm } from "@/components/forms/BookForms";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";

export default async function NewPublicationPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  await requireSession();
  const { type } = await searchParams;
  return <><p className="crumbs"><Link href="/workspace/books">Bookshelf</Link> / New</p><PageHead title="Add a title" intro="No prices here: once it’s on your bookshelf, every printer offering this product prices it for you." /><PublicationForm initialType={type} /></>;
}
