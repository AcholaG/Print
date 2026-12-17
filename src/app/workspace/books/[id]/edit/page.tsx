import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicationForm } from "@/components/forms/BookForms";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { publicationFor } from "@/lib/books-data";

export default async function EditPublicationPage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const pub = await publicationFor((await params).id, s.org.id);
  if (!pub) notFound();
  const p = pub.publication;
  return <><p className="crumbs"><Link href="/workspace/books">Bookshelf</Link> / <Link href={`/workspace/books/${p.id}`}>{p.title}</Link> / Edit</p><PageHead title="Edit title" />
    <PublicationForm existing={{ id: p.id, template: p.template, title: p.title, subtitle: p.subtitle, contributors: p.contributors, edition: p.edition, isbn: p.isbn, description: p.description, spec: pub.spec }} /></>;
}
