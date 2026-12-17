import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ProductForm } from "@/components/forms/ProductForm";
import { PageHead } from "@/components/workspace/PageHead";
import { requireKind } from "@/lib/auth";

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireKind("supplier");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const p = schema.products;
  const [listing] = await db.select({ id: p.id, title: p.title, category: p.category, description: p.description, offer: p.offer, photoKey: p.photoKey })
    .from(p).where(and(eq(p.id, id), eq(p.orgId, session.org.id)));
  if (!listing) notFound();
  return <>
    <p className="crumbs"><Link href="/workspace/listings">Products and services</Link> / Edit</p>
    <PageHead title={`Edit ${listing.title}`} />
    <ProductForm supplier listing={listing} />
  </>;
}
