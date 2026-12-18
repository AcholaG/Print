import Link from "next/link";
import type { Metadata } from "next";
import { CompanyCard } from "@/components/network/Cards";
import { OpportunityTable } from "@/components/home/OpportunityTable";
import { Empty, PageIntro } from "@/components/ui";
import { regions } from "@/lib/accounts";
import { ALL_CATEGORIES, categoriesMatching, categoryBySlug } from "@/lib/categories";
import { listOpen } from "@/lib/data/opportunities";
import { listOrgs } from "@/lib/data/orgs";
import { plural } from "@/lib/format";
import { clean, type Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Search | Printopia", robots: { index: false } };

/** One search across companies (including their categories) and open opportunities. */
export default async function SearchPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = clean(sp.q);
  const region = regions.find((r) => r === sp.in);
  const cats = q ? categoriesMatching(q).map((c) => categoryBySlug(c)!) : [];
  const [companies, opportunities] = q || region
    ? await Promise.all([listOrgs({ q, region, kinds: ["printer", "supplier", "corporate"], limit: 12 }), listOpen({ q, region, limit: 20 })])
    : [[], []];
  const where = region ? ` in ${region.split(",")[0]}` : "";
  return (
    <>
      <PageIntro eyebrow="Search" title={q ? `Results for “${q}”${where}` : region ? `Everything${where}` : "Search Printopia"}
        subtitle={q || region ? `${plural(companies.length, "company", "companies")} and ${plural(opportunities.length, "open opportunity", "open opportunities")}.` : "Search companies, categories, print jobs and tenders."} />
      <form className="card search-form" action="/search" role="search">
        <input name="q" aria-label="What do you need?" placeholder="Packaging, books, banners, a company name…" defaultValue={q ?? ""} />
        <select name="in" aria-label="Location" defaultValue={region ?? ""}><option value="">All locations</option>{regions.map((r) => <option key={r}>{r}</option>)}</select>
        <button className="primary">Search</button>
      </form>
      {cats.length ? (
        <section><h2 className="section-heading">Categories</h2>
          <div className="chips">{cats.map((c) => <Link className="tag" key={c.slug} href={`/companies?cat=${c.slug}${region ? `&in=${encodeURIComponent(region)}` : ""}`}>{c.label}</Link>)}</div>
        </section>
      ) : null}
      {q || region ? (
        <>
          <section><h2 className="section-heading">Companies</h2>
            {companies.length ? <div className="company-grid">{companies.map((r) => <CompanyCard key={r.org.id} row={r} />)}</div> : <Empty>No companies match.</Empty>}
          </section>
          <section><h2 className="section-heading">Open opportunities</h2>
            {opportunities.length ? <div className="card"><OpportunityTable rows={opportunities} showKind caption="Open opportunities" /></div> : <Empty>No open jobs, tenders or requests match.</Empty>}
          </section>
        </>
      ) : (
        <section><h2 className="section-heading">Browse by category</h2>
          <div className="chips">{ALL_CATEGORIES.map((c) => <Link className="tag" key={c.slug} href={`/companies?cat=${c.slug}`}>{c.label}</Link>)}</div>
        </section>
      )}
    </>
  );
}
