import Link from "next/link";
import { ProductForm } from "@/components/forms/ProductForm";
import { requireKind } from "@/lib/auth";
import { PageHead } from "@/components/workspace/PageHead";

export default async function NewListingPage() {
  const session = await requireKind("printer", "supplier");
  return <><p className="crumbs"><Link href="/workspace/listings">Products and services</Link> / New</p><PageHead title="Add a product or service" /><ProductForm supplier={session.org.kind === "supplier"} /></>;
}
