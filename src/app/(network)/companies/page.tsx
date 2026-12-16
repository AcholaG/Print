import type { Metadata } from "next";
import { Empty, PageIntro } from "@/components/ui";
import { CompanyCard } from "@/components/network/Cards";
import { Filters } from "@/components/network/Filters";
import { ACCOUNT, type OrgKind } from "@/lib/accounts";
import { listOrgs } from "@/lib/data/orgs";
import { clean, type Search } from "@/lib/viewer";
import { categoryBySlug, PRINT_CATEGORIES, SUPPLY_CATEGORIES } from "@/lib/categories";

export const metadata: Metadata = { title: "Company directory | Printopia" };
const tabs: OrgKind[] = ["printer", "supplier", "corporate"];

export default async function CompaniesPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const kind = tabs.find((t) => t === sp.tab);
  const category = categoryBySlug(sp.cat);
  const rows = await listOrgs({ q: clean(sp.q), region: clean(sp.in), kind, kinds: kind ? undefined : tabs, category: category?.slug });
  return (
    <>
      <PageIntro eyebrow="Company directory" title={category ? category.label : "Company directory"} subtitle={category ? `${category.hint}. Companies that list this category on their profile.` : "Printing businesses, suppliers and the organizations that buy print."} />
      <Filters tabs={[{ value: "", label: "All" }, ...tabs.map((t) => ({ value: t, label: `${ACCOUNT[t].plural}` }))]}
        categories={[{ label: "Printing", options: PRINT_CATEGORIES }, { label: "Supplies", options: SUPPLY_CATEGORIES }]} />
      <div className="company-grid">{rows.length ? rows.map((r) => <CompanyCard key={r.org.id} row={r} />) : <Empty>No matching companies.</Empty>}</div>
    </>
  );
}
