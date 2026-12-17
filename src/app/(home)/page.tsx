import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import type { ComponentType } from "react";
import {
  ArrowRight, BadgeCheck, Boxes, ClipboardList, Cog, Droplet, FileText, Layers, PackageCheck, Scale, Search, Wrench,
} from "lucide-react";
import { OpportunityTable } from "@/components/home/OpportunityTable";
import { Avatar, Reputation } from "@/components/ui";
import { ACCOUNT, canPost, regions, type OrgKind } from "@/lib/accounts";
import { getSession } from "@/lib/auth";
import { categoryLabels, SUPPLY_CATEGORIES } from "@/lib/categories";
import { ProductCard, ServiceCard } from "@/components/catalog/Cards";
import { listServices, listStore } from "@/lib/catalog/data";
import { activityFor, businessCounts, categoryCounts, companiesToDiscover, openCounts, showcase } from "@/lib/data/home";
import { listOpen } from "@/lib/data/opportunities";
import { featuredOrgs, topPrinters, TOP_WINDOW_DAYS } from "@/lib/data/orgs";
import { plural } from "@/lib/format";
import { logoUrl, mediaUrl } from "@/lib/media-url";

export const metadata: Metadata = {
  title: "Printopia | Find printing companies and compare quotes",
  description: "Find printing companies, request quotations, publish tenders and source supplies across Kenya and East Africa.",
};

const PRINT_TILES = [
  { slug: "packaging", label: "Packaging & Boxes" },
  { slug: "labels", label: "Labels & Stickers" },
  { slug: "books", label: "Books & Catalogues" },
  { slug: "signage", label: "Banners & Signage" },
  { slug: "commercial", label: "Flyers & Brochures" },
  { slug: "textiles", label: "Branded Apparel" },
] as const;

// Department strip under the header (like a store's department bar): what people come to buy, one click away.
const DEPARTMENTS = [
  { href: "/companies?tab=printer", label: "All printing" },
  { href: "/companies?tab=printer&cat=packaging", label: "Packaging" },
  { href: "/companies?tab=printer&cat=labels", label: "Labels & stickers" },
  { href: "/companies?tab=printer&cat=books", label: "Books" },
  { href: "/companies?tab=printer&cat=signage", label: "Banners & signage" },
  { href: "/companies?tab=printer&cat=commercial", label: "Flyers & brochures" },
  { href: "/companies?tab=printer&cat=textiles", label: "Branded apparel" },
  { href: "/companies?tab=printer&cat=promotional", label: "Promotional items" },
  { href: "/companies?tab=supplier", label: "Paper & supplies" },
  { href: "/tenders", label: "Tenders" },
  { href: "/jobs", label: "Print jobs" },
  // On phones the header's menu row is hidden, so the strip also carries its links.
  { href: "/trade", label: "Trade printing", mobileOnly: true },
  { href: "/suppliers?tab=requests", label: "Supply requests", mobileOnly: true },
  { href: "/feed", label: "Industry feed", mobileOnly: true },
  { href: "/procurement", label: "For companies", mobileOnly: true },
  { href: "/sign-up?type=printer", label: "List your business", mobileOnly: true },
] as { href: string; label: string; mobileOnly?: boolean }[];

// Shown only once there are enough businesses for the numbers to reassure rather than discourage.
const TRUST_MIN_BUSINESSES = 10;

const ICONS: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  paper: Layers, "packaging-materials": Boxes, inks: Droplet, machinery: Cog, "technical-services": Wrench,
};

export default async function DiscoverPage() {
  const s = await getSession();
  const kind = s?.org.kind;
  const [tenders, jobs, counts, cats, companies, featured, top, photos, activity, biz] = await Promise.all([
    listOpen({ kinds: ["tender"], limit: 5 }), listOpen({ kinds: ["print_job"], limit: 5 }), openCounts(), categoryCounts(),
    companiesToDiscover(3), featuredOrgs(["printer", "supplier"], 4), topPrinters(5), showcase(6),
    s ? activityFor(s.org.id, s.org.kind) : Promise.resolve([]), businessCounts(),
  ]);
  // Priced services and store products, like a shop's product rows. Shown only when there are some.
  const [printProducts, storeProducts] = await Promise.all([listServices({ limit: 8 }), listStore({ limit: 12 })]);
  const pricedStore = storeProducts.filter((r) => r.product.priceMinor).slice(0, 4);
  const openWork = counts.print_job + counts.tender;
  const showTrust = biz.printers + biz.suppliers >= TRUST_MIN_BUSINESSES;

  const jobHref = kind && canPost(kind, "print_job") ? "/workspace/requests/new?kind=job" : "/request-quote";
  const tenderHref = kind && canPost(kind, "tender") ? "/workspace/requests/new?kind=tender" : "/procurement";

  return (
    <>
      <nav className="dept-strip" aria-label="Departments">
        <div className="home-in">{DEPARTMENTS.map((d) => <Link key={d.href} href={d.href} className={d.mobileOnly ? "m-only" : undefined}>{d.label}</Link>)}</div>
      </nav>

      <section className="market-hero">
        <div className="home-in market-hero-in">
          <div>
            <h1>Find printing companies.<br />Compare quotes.</h1>
            <p>Source packaging, books, banners and more across Kenya and East Africa.</p>
            <form className="home-search market-search" action="/companies" role="search">
              <input type="hidden" name="tab" value="printer" />
              <label className="home-search-what"><Search size={19} aria-hidden="true" /><input name="q" aria-label="What do you need printed?" placeholder="What do you need printed?" /></label>
              <select name="in" aria-label="Location"><option value="">All locations</option>{regions.map((r) => <option key={r}>{r}</option>)}</select>
              <button className="primary">Search</button>
            </form>
            <div className="market-hero-actions">
              <Link className="primary" href={jobHref}>Request a Quote <ArrowRight size={16} /></Link>
              <Link className="text-btn" href={tenderHref}>Publish a Tender</Link>
            </div>
          </div>
          <Image className="market-hero-image" src="/print/hero.webp" alt="" width={756} height={338} unoptimized preload />
        </div>
        <div className="home-in">
          <ol className="how-strip" aria-label="How Printopia works">
            <li><ClipboardList size={22} strokeWidth={1.8} /><span><b>1. Tell us what you need</b><small>Describe the job once: quantity, size, finish, delivery.</small></span></li>
            <li><Scale size={22} strokeWidth={1.8} /><span><b>2. Compare quotes</b><small>Printers quote privately. Compare price, delivery time and ratings.</small></span></li>
            <li><PackageCheck size={22} strokeWidth={1.8} /><span><b>3. Choose and get it printed</b><small>Award the job, receive your order, then rate the printer.</small></span></li>
          </ol>
          {showTrust ? (
            <p className="trust-bar">{plural(biz.printers, "printing business", "printing businesses")} · {plural(biz.suppliers, "supplier")} · {plural(openWork, "open job or tender", "open jobs and tenders")} · Quotes are private and free to request</p>
          ) : null}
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

        <section id="printing-services">
          <Head title="What are you printing?" href="/companies?tab=printer" link="All printing services" />
          <div className="market-categories">{PRINT_TILES.map(({ slug, label }) => (
            <Link key={slug} className="market-category" href={`/companies?tab=printer&cat=${slug}`}>
              <Image src={`/print/${slug}.webp`} alt="" width={384} height={384} unoptimized />
              <b>{label}</b>
            </Link>
          ))}</div>
        </section>

        {printProducts.length ? (
          <section>
            <Head title="Order printing online" sub="Fixed prices from printers: choose your options, upload your design, pay and track it." href="/companies?tab=printer" link="All printers" />
            <div className="buy-grid">{printProducts.map((row) => <ServiceCard key={row.service.id} row={row} />)}</div>
          </section>
        ) : null}

        {companies.length ? (
          <section>
            <Head title="Printing companies" href="/companies?tab=printer" link="Browse all printers" />
            <div className="home-companies">{companies.map(({ org, ...rep }) => (
              <article key={org.id} className="vendor">
                <div className="vendor-head">
                  <Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} />
                  <span><Link className="plain-link" href={`/companies/${org.slug}`}><b>{org.name}</b></Link><small className="muted">{ACCOUNT[org.kind].label} · {org.location.split(",")[0]}</small></span>
                </div>
                {org.verifiedAt ? <span className="vendor-verified"><BadgeCheck size={15} /> Business verified</span> : null}
                <p className="clamp">{org.description || "No description yet."}</p>
                <div className="chips">{[...new Set([...categoryLabels(org.categories), ...org.services])].slice(0, 3).map((x) => <span className="tag" key={x}>{x}</span>)}</div>
                <Reputation {...rep} compact />
                <Link className="secondary" href={`/companies/${org.slug}`}>View Portfolio</Link>
              </article>
            ))}</div>
          </section>
        ) : null}

        {tenders.length || jobs.length ? (
          <section>
            <Head title="Open print opportunities" sub="Browse jobs and tenders. Quotes and bids stay private." />
            <div className="home-two">
              {tenders.length ? <OpportunityPanel title="Latest tenders" href="/tenders" total={counts.tender} rows={tenders} /> : null}
              {jobs.length ? <OpportunityPanel title="Latest print jobs" href="/jobs" total={counts.print_job} rows={jobs} /> : null}
            </div>
          </section>
        ) : null}

        <section className="market-procurement">
          <div><h2>Print procurement for companies</h2><p>Collect quotes for a job or run an open or invite-only tender for a larger contract.</p></div>
          <Link className="secondary" href={tenderHref}>Publish a Tender <ArrowRight size={16} /></Link>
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

        {pricedStore.length ? (
          <section>
            <Head title="Supplies for printers" sub="Paper, inks, machinery and parts you can order and pay for on Printopia." href="/suppliers?tab=products" link="All supplies" />
            <div className="buy-grid">{pricedStore.map((row) => <ProductCard key={row.product.id} row={row} />)}</div>
          </section>
        ) : null}

        <section>
          <Head title="Supplier marketplace" sub="Materials, machinery and services for printing businesses." href="/suppliers" link="Open the marketplace" />
          <div className="home-cats supply">{SUPPLY_CATEGORIES.map((c) => <CategoryTile key={c.slug} slug={c.slug} label={c.label} hint={c.hint} n={cats[c.slug] ?? 0} href={`/companies?tab=supplier&cat=${c.slug}`} />)}</div>
        </section>

        {photos.length ? (
          <section>
            <Head title="Industry showcase" sub="Recent work and news from businesses on Printopia." href="/feed" link="Open the industry feed" />
            <div className="home-showcase">{photos.map((p) => (
              <Link key={p.id} href={`/companies/${p.author.slug}`} className="showcase-tile">
                {/* eslint-disable-next-line @next/next/no-img-element -- served from our own /media route */}
                <img src={mediaUrl(p.image) ?? undefined} alt="" loading="lazy" />
                <span><b>{p.author.name}</b><small>{p.body.slice(0, 80)}{p.body.length > 80 ? "…" : ""}</small></span>
              </Link>
            ))}</div>
          </section>
        ) : null}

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

function OpportunityPanel({ title, href, total, rows }: { title: string; href: string; total: number; rows: Awaited<ReturnType<typeof listOpen>> }) {
  return (
    <div className="home-panel">
      <div className="home-panel-head"><h3>{title}</h3>{total ? <Link className="text-btn" href={href}>View all {total} <ArrowRight size={15} /></Link> : null}</div>
      <OpportunityTable rows={rows} caption={title} />
    </div>
  );
}
