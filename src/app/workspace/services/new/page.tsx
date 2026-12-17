import Link from "next/link";
import { redirect } from "next/navigation";
import { ServiceForm } from "@/components/forms/CatalogForms";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { templateById } from "@/lib/catalog/templates";

export default async function NewServicePage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const s = await requireSession();
  const t = templateById((await searchParams).template);
  if (s.org.kind !== "printer" || !t) redirect("/workspace/services");
  return <><p className="crumbs"><Link href="/workspace/services">Services</Link> / New</p><PageHead title={t.name} intro={t.description} /><ServiceForm template={t} /></>;
}
