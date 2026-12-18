import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteService } from "@/app/actions/catalog";
import { ServiceForm } from "@/components/forms/CatalogForms";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { serviceById } from "@/lib/catalog/data";

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const s = await requireSession();
  const row = await serviceById((await params).id);
  if (!row || row.service.orgId !== s.org.id) notFound();
  const x = row.service;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/services">Services</Link> / {x.title}</p>
      <PageHead title={x.title} intro={row.template.name} action={<form action={deleteService}><input type="hidden" name="id" value={x.id} /><button className="text-btn danger">Delete</button></form>} />
      <ServiceForm template={row.template} existing={{ id: x.id, title: x.title, description: x.description, currency: x.currency, leadTimeDays: x.leadTimeDays, designFeeMinor: x.designFeeMinor, sampleFeeMinor: x.sampleFeeMinor, active: x.active, pricing: row.pricing }} />
    </>
  );
}
