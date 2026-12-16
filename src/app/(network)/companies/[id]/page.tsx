import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Building2, MapPin } from "lucide-react";
import { Avatar } from "@/components/ui";
import { CompanyActions, CompanyActivity } from "@/components/network/CompanyActions";
import { companies, companyById } from "@/lib/demo";

export function generateStaticParams() { return companies.map((c) => ({ id: c.id })); }

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const c = companyById((await params).id);
  return c ? { title: `${c.name} | Print`, description: c.description } : {};
}

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const c = companyById((await params).id);
  if (!c) notFound();
  return (
    <>
      <p className="crumbs"><Link href="/companies">Company directory</Link> / {c.name}</p>
      <article className="card portal">
        <div className="portal-cover"><Building2 size={84} /></div>
        <div className="portal-body">
          <Avatar name={c.name} role={c.role} />
          <h1 className="detail-title">{c.name}</h1>
          <p className="muted">{c.role} · <MapPin size={14} /> {c.location}</p>
          <p>{c.description}</p>
          <div className="chips">{c.services.map((s) => <span className="tag" key={s}>{s}</span>)}</div>
          <p className="muted small">Not verified. Fictional sample company.</p>
          <CompanyActions company={c} />
        </div>
      </article>
      <CompanyActivity company={c} />
    </>
  );
}
