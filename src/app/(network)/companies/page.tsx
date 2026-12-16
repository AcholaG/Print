import type { Metadata } from "next";
import { Empty, PageIntro } from "@/components/ui";
import { CompanyCard } from "@/components/network/Cards";
import { Filters } from "@/components/network/Filters";
import { ACCOUNT, type OrgKind } from "@/lib/accounts";
import { listOrgs } from "@/lib/data/orgs";
import { clean, viewerContext, type Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Company directory | Print" };
const tabs: OrgKind[] = ["printer", "supplier", "corporate"];

export default async function CompaniesPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const kind = tabs.find((t) => t === sp.tab);
  const [{ viewer, following }, rows] = await Promise.all([viewerContext(), listOrgs({ q: clean(sp.q), region: clean(sp.in), kind, kinds: kind ? undefined : tabs })]);
  return (
    <>
      <PageIntro eyebrow="Company directory" title="Company directory" subtitle="Printing businesses, suppliers and the organizations that buy print." />
      <Filters tabs={[{ value: "", label: "All" }, ...tabs.map((t) => ({ value: t, label: `${ACCOUNT[t].plural}` }))]} />
      <div className="company-grid">{rows.length ? rows.map((r) => <CompanyCard key={r.org.id} row={r} viewer={viewer} following={following.has(r.org.id)} back="/companies" />) : <Empty>No matching companies.</Empty>}</div>
    </>
  );
}
