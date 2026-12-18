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
  return <><p className="crumbs"><Link href="/workspace/print-on-demand">Print on Demand</Link> / <Link href={`/workspace/print-on-demand/${p.id}`}>{p.title}</Link> / Edit</p><PageHead title="Edit item" />
    <PublicationForm existing={{ id: p.id, template: p.template, title: p.title, contributors: p.contributors, edition: p.edition, description: p.description, spec: pub.spec }} /></>;
}
