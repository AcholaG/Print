import Link from "next/link";
import { ProductForm } from "@/components/forms/WorkForms";
import { PageHead } from "@/components/workspace/PageHead";

export default function NewListingPage() {
  return <><p className="crumbs"><Link href="/workspace/listings">Products and services</Link> / New</p><PageHead title="Add a product or service" /><ProductForm /></>;
}
