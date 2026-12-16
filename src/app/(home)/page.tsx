import Link from "next/link";
import type { Metadata } from "next";
import type { ComponentType, ReactNode } from "react";
import {
  ArrowRight, BadgeCheck, BookOpen, Boxes, Briefcase, ClipboardList, Cog, Droplet, FileSignature, FileText, Gift, Layers,
  Package, PenTool, Scissors, Search, ShieldCheck, Shirt, Signpost, Tag, Truck, Wrench,
} from "lucide-react";
import { OpportunityTable } from "@/components/home/OpportunityTable";
import { Avatar, Reputation } from "@/components/ui";
import { ACCOUNT, canPost, regions, type OrgKind } from "@/lib/accounts";
import { getSession } from "@/lib/auth";
import { categoryLabels, PRINT_CATEGORIES, SUPPLY_CATEGORIES } from "@/lib/categories";
import { activityFor, categoryCounts, companiesToDiscover, openCounts, showcase } from "@/lib/data/home";
import { listOpen } from "@/lib/data/opportunities";
import { featuredOrgs, topPrinters, TOP_WINDOW_DAYS } from "@/lib/data/orgs";
import { plural } from "@/lib/format";
import { logoUrl, mediaUrl } from "@/lib/media-url";

export const metadata: Metadata = {
  title: "Printopia | The business of print, connected",
  description: "Find printing companies, request quotations, publish tenders and source supplies across Kenya and East Africa.",
};

const ICONS: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  commercial: FileText, packaging: Package, books: BookOpen, labels: Tag, signage: Signpost, textiles: Shirt, promotional: Gift,
  security: ShieldCheck, design: PenTool, finishing: Scissors,
  paper: Layers, "packaging-materials": Boxes, inks: Droplet, machinery: Cog, "technical-services": Wrench,
};

/** Discover: a commercial front page. Every number on it is a count from our own records; empty sections invite the first post. */
export default async function DiscoverPage() {
  const s = await getSession();
  const kind = s?.org.kind;
  const [tenders, jobs, counts, cats, companies, featured, top, photos, activity] = await Promise.all([
    listOpen({ kinds: ["tender"], limit: 5 }), listOpen({ kinds: ["print_job"], limit: 5 }), openCounts(), categoryCounts(),
    companiesToDiscover(6), featuredOrgs(["printer", "supplier"], 4), topPrinters(5), showcase(6),
    s ? activityFor(s.org.id, s.org.kind) : Promise.resolve([]),
  ]);

  // Actions go straight to the right form when the account can use it; otherwise to sign-up or the relevant list.
  const newRequest = (k: "job" | "tender" | "supply") => `/workspace/requests/new?kind=${k}`;
  const jobHref = kind ? (canPost(kind, "print_job") ? newRequest("job") : "/companies?tab=printer") : "/sign-up?type=individual";
  const tenderHref = kind ? (canPost(kind, "tender") ? newRequest("tender") : "/tenders") : "/sign-up?type=corporate";
  const actions = [
    { icon: ClipboardList, title: "Request a quotation", text: "Describe the job once and compare quotations from printing businesses.", who: "For buyers",
      href: jobHref, cta: kind && !canPost(kind, "print_job") ? "Find printers" : "Post a print job" },
    { icon: FileSignature, title: "Publish a tender", text: "Open or invite-only tenders for larger contracts. Bids stay private to you; compare and award.", who: "For companies and institutions",
      href: kind ? tenderHref : "/procurement", cta: kind && !canPost(kind, "tender") ? "See open tenders" : kind ? "Publish a tender" : "How procurement works" },
    { icon: Briefcase, title: "Find work", text: "Print jobs, tenders and trade printing from clients and other printers.", who: "For printing businesses",
      href: "/jobs", cta: "Browse opportunities" },
    { icon: Truck, title: "Source supplies", text: "Paper, inks, machinery and technical services from suppliers.", who: "For printers and suppliers",
      href: kind === "printer" ? newRequest("supply") : "/companies?tab=supplier", cta: kind === "printer" ? "Post a supply request" : "Find suppliers" },
  ];

  return (
    <>
      <section className="home-hero">
        <div className="home-in">
          <span className="home-eyebrow">Kenya · East Africa</span>
          <h1>The business of print, connected.</h1>
          <p>Find printing partners, request quotations, publish tenders and source supplies, all in one place.</p>
          <form className="home-search" action="/search" role="search">
            <label className="home-search-what"><Search size={19} aria-hidden="true" /><input name="q" aria-label="What do you need?" placeholder="What do you need? Packaging, books, banners, a company…" /></label>
            <select name="in" aria-label="Location"><option value="">All locations</option>{regions.map((r) => <option key={r}>{r}</option>)}</select>
            <button className="primary">Search</button>
          </form>
          <p className="home-popular">Popular: {PRINT_CATEGORIES.slice(0, 5).map((c, i) => <span key={c.slug}>{i ? " · " : null}<Link href={`/companies?cat=${c.slug}`}>{c.label}</Link></span>)}</p>
        </div>
      </section>

      <div className="home-in home-body">
        {s && activity.length ? (
          <section className="home-activity" aria-label="Your activity">
            <span className="home-activity-who"><b>{s.org.name}</b><small>{ACCOUNT[s.org.kind].label}</small></span>
            {activity.map((a) => <Link key={a.many} href={a.href} className={a.value ? "hot" : ""}><b>{a.value}</b> {a.value === 1 ? a.one : a.many}</Link>)}
            <Link className="primary" href="/workspace">Open workspace <ArrowRight size={16} /></Link>
          </section>
        ) : null}

        <section className="home-actions" aria-label="Get started">
          {actions.map((a) => (
            <Link key={a.title} className="home-action" href={a.href}>
              <a.icon size={24} strokeWidth={1.7} />
              <small>{a.who}</small>
              <b>{a.title}</b><span>{a.text}</span>
              <em>{a.cta} <ArrowRight size={15} /></em>
            </Link>
          ))}
        </section>

        <section>
          <Head title="Printing services" sub="Browse printing businesses by what they produce." href="/companies?tab=printer" link="All printing businesses" />
          <div className="home-cats">{PRINT_CATEGORIES.map((c) => <CategoryTile key={c.slug} slug={c.slug} label={c.label} hint={c.hint} n={cats[c.slug] ?? 0} href={`/companies?cat=${c.slug}`} />)}</div>
        </section>

        <section>
          <Head title="Open opportunities" sub="Tenders and print jobs open for bids. Quotations are private to the buyer." />
          {tenders.length || jobs.length ? (
            <div className="home-two">
              <OpportunityPanel title="Latest tenders" href="/tenders" total={counts.tender} rows={tenders} empty={<>No open tenders right now. <Link href={tenderHref}>Publish one</Link></>} />
              <OpportunityPanel title="Latest print jobs" href="/jobs" total={counts.print_job} rows={jobs} empty={<>No open print jobs right now. <Link href={jobHref}>Post one</Link></>} />
            </div>
          ) : (
            <div className="home-empty">
              <b>No open tenders or print jobs yet.</b>
              <p>Printopia is new. Post the first request and printing businesses can start quoting.</p>
              <div className="home-empty-actions">
                <Link className="primary" href={tenderHref}>Publish a tender</Link>
                <Link className="secondary" href={jobHref}>Request a quotation</Link>
              </div>
            </div>
          )}
          {counts.trade_printing || counts.supply_request ? (
            <p className="home-also">Also open:{" "}
              {counts.trade_printing ? <Link href="/trade">{plural(counts.trade_printing, "trade printing request")}</Link> : null}
              {counts.trade_printing && counts.supply_request ? " · " : null}
              {counts.supply_request ? <Link href="/suppliers?tab=requests">{plural(counts.supply_request, "supply request")}</Link> : null}</p>
          ) : null}
        </section>

        <section>
          <Head title="Printing companies and suppliers" sub="Verified businesses first, then the newest to join." href="/companies" link="Company directory" />
          {companies.length ? (
            <div className="home-companies">{companies.map(({ org, ...rep }) => (
              <article key={org.id} className="vendor">
                <div className="vendor-head">
                  <Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} />
                  <span><Link className="plain-link" href={`/companies/${org.slug}`}><b>{org.name}</b></Link><small className="muted">{ACCOUNT[org.kind].label} · {org.location.split(",")[0]}</small></span>
                </div>
                {org.verifiedAt ? <span className="vendor-verified"><BadgeCheck size={15} /> Business verified</span> : null}
                <p className="clamp">{org.description || "No description yet."}</p>
                <div className="chips">{[...categoryLabels(org.categories), ...org.services].slice(0, 3).map((x) => <span className="tag" key={x}>{x}</span>)}</div>
                <Reputation {...rep} compact />
                <Link className="secondary" href={`/companies/${org.slug}`}>View company</Link>
              </article>
            ))}</div>
          ) : (
            <div className="home-empty">
              <b>Be among the first businesses on Printopia.</b>
              <p>Create a profile, list what you print or supply, and start quoting for jobs and tenders.</p>
              <div className="home-empty-actions"><Link className="primary" href="/sign-up?type=printer">List a printing business</Link><Link className="secondary" href="/sign-up?type=supplier">List a supplier</Link></div>
            </div>
          )}
        </section>

        {top.length ? (
          <section>
            <Head title="Most active printing businesses" sub={`Ranked by jobs completed on Printopia in the last ${TOP_WINDOW_DAYS} days, then rating. Only businesses with completed jobs are listed.`} href="/companies?tab=printer" link="All printers" />
            <ol className="home-ranked">{top.map(({ org, recentJobs, rating, ratings }, i) => (
              <li key={org.id}>
                <span className="rank">{i + 1}</span>
                <Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} />
                <span className="grow"><Link className="plain-link" href={`/companies/${org.slug}`}><b>{org.name}</b></Link><small className="muted">{org.location.split(",")[0]}{org.categories.length ? ` · ${categoryLabels(org.categories).slice(0, 2).join(", ")}` : ""}</small></span>
                <span className="home-ranked-figures"><b>{plural(recentJobs, "job")}</b> in {TOP_WINDOW_DAYS} days{ratings && rating != null ? <> · <span className="stars">★ {rating.toFixed(1)}</span> ({ratings})</> : null}</span>
              </li>
            ))}</ol>
          </section>
        ) : null}

        {featured.length ? (
          <section>
            <Head title="Featured businesses" sub="Paid placement. It never changes the rankings." />
            <div className="home-featured">{featured.map(({ org }) => (
              <Link key={org.id} className="vendor-chip" href={`/companies/${org.slug}`}><Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} /><span><b>{org.name}</b><small className="muted">{ACCOUNT[org.kind].short} · {org.location.split(",")[0]}</small></span><span className="tag">Featured</span></Link>
            ))}</div>
          </section>
        ) : null}

        <section>
          <Head title="Supplier marketplace" sub="Materials, machinery and services for printing businesses." href="/suppliers" link="Open the marketplace" />
          <div className="home-cats supply">{SUPPLY_CATEGORIES.map((c) => <CategoryTile key={c.slug} slug={c.slug} label={c.label} hint={c.hint} n={cats[c.slug] ?? 0} href={`/companies?tab=supplier&cat=${c.slug}`} />)}</div>
        </section>

        <section>
          <Head title="Industry showcase" sub="Recent work and news from businesses on Printopia." href="/feed" link="Open the industry feed" />
          {photos.length ? (
            <div className="home-showcase">{photos.map((p) => (
              <Link key={p.id} href={`/companies/${p.author.slug}`} className="showcase-tile">
                {/* eslint-disable-next-line @next/next/no-img-element -- served from our own /media route */}
                <img src={mediaUrl(p.image) ?? undefined} alt="" loading="lazy" />
                <span><b>{p.author.name}</b><small>{p.body.slice(0, 80)}{p.body.length > 80 ? "…" : ""}</small></span>
              </Link>
            ))}</div>
          ) : <p className="muted home-also">No photos posted yet. Businesses share finished work, new equipment and spare capacity on the <Link href="/feed">industry feed</Link>.</p>}
        </section>

        {!s ? (
          <section className="home-join">
            <div><h2>Join Printopia</h2><p>Free for printing businesses, suppliers and clients. Paid plans only add extras.</p></div>
            <div className="home-join-types">{(["printer", "supplier", "corporate", "individual"] as OrgKind[]).map((k) => (
              <Link key={k} href={`/sign-up?type=${k}`}><b>{ACCOUNT[k].label}</b><small>{ACCOUNT[k].blurb}</small></Link>
            ))}</div>
          </section>
        ) : null}
      </div>
    </>
  );
}

function Head({ title, sub, href, link }: { title: string; sub?: string; href?: string; link?: string }) {
  return (
    <div className="home-head">
      <div><h2>{title}</h2>{sub ? <p className="muted">{sub}</p> : null}</div>
      {href ? <Link className="text-btn" href={href}>{link} <ArrowRight size={15} /></Link> : null}
    </div>
  );
}

function CategoryTile({ slug, label, hint, n, href }: { slug: string; label: string; hint: string; n: number; href: string }) {
  const Icon = ICONS[slug] ?? FileText;
  return (
    <Link className="cat-tile" href={href}>
      <Icon size={22} strokeWidth={1.7} />
      <b>{label}</b><small>{hint}</small>
      {n ? <span className="cat-count">{plural(n, "company", "companies")}</span> : null}
    </Link>
  );
}

function OpportunityPanel({ title, href, total, rows, empty }: { title: string; href: string; total: number; rows: Awaited<ReturnType<typeof listOpen>>; empty: ReactNode }) {
  return (
    <div className="home-panel">
      <div className="home-panel-head"><h3>{title}</h3>{total ? <Link className="text-btn" href={href}>View all {total} <ArrowRight size={15} /></Link> : null}</div>
      {rows.length ? <OpportunityTable rows={rows} caption={title} /> : <p className="muted home-panel-empty">{empty}</p>}
    </div>
  );
}
