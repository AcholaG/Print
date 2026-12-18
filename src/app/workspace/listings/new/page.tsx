import Link from "next/link";
import { ProductForm } from "@/components/forms/CatalogForms";
import { PageHead } from "@/components/workspace/PageHead";

export default function NewListingPage() {
  return <><p className="crumbs"><Link href="/workspace/listings">Store</Link> / New</p><PageHead title="Add a product" intro="With a price, buyers can order and pay on Printopia. Without one, they message you." /><ProductForm /></>;
}
