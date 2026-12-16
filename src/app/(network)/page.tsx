import Link from "next/link";
import type { Metadata } from "next";
import { ArrowUpRight, Package } from "lucide-react";
import { Avatar, Empty, Reputation } from "@/components/ui";
import { OpportunityCard, PostCard } from "@/components/network/Cards";
import { ACCOUNT } from "@/lib/accounts";
import { listPosts } from "@/lib/data/feed";
import { listOpen } from "@/lib/data/opportunities";
import { featuredOrgs, listOrgs, topPrinters } from "@/lib/data/orgs";
import { logoUrl } from "@/lib/media-url";
import { viewerContext } from "@/lib/viewer";

export const metadata: Metadata = { title: "Printopia | The business of print, connected", description: "Tenders, print jobs, printing businesses and suppliers across East Africa." };

export default async function DiscoverPage() {
  const { s, viewer, saved } = await viewerContext();
  const [tenders, jobs, supply, trade, printers, suppliers, posts, featured] = await Promise.all([
    listOpen({ kinds: ["tender"], limit: 3 }), listOpen({ kinds: ["print_job"], limit: 3 }), listOpen({ kinds: ["supply_request"], limit: 2 }),
    listOpen({ kinds: ["trade_printing"], limit: 2 }), topPrinters(5), listOrgs({ kind: "supplier" }), listPosts({ viewerUserId: s?.user.id, limit: 2 }),
    featuredOrgs(["printer", "supplier"], 4),
  ]);
  const showSupplierFirst = s?.org.kind === "supplier";
  return (
    <>
      <section className="hero">
        <div>
          <span className="hero-label">DISCOVER · EAST AFRICA’S PRINT NETWORK</span>
          <h2>Tenders, print jobs and the businesses that deliver them.</h2>
          <p>Clients post work; printing businesses bid; suppliers keep production moving.</p>
          {s ? <Link className="hero-button" href="/workspace">Go to your workspace <ArrowUpRight size={17} /></Link> : <Link className="hero-button" href="/sign-up">Join as a printer, supplier or client <ArrowUpRight size={17} /></Link>}
        </div>
        <div className="hero-graphic" aria-hidden="true"><div className="orbit" /><div className="orbit second" /><div className="hero-icon"><Package size={63} strokeWidth={1.3} /></div><i /><i /><i /></div>
      </section>

      {showSupplierFirst ? <Section title="Supply requests from printers" href="/suppliers?tab=requests" rows={supply} empty="No open supply requests." viewer={viewer} saved={saved} /> : null}
      <Section title="Open tenders" href="/tenders" rows={tenders} empty="No open tenders yet." viewer={viewer} saved={saved} />
      <Section title="New print jobs" href="/jobs" rows={jobs} empty="No open print jobs yet." viewer={viewer} saved={saved} />

      <div className="split section-heading"><h2>Top printing businesses</h2><Link className="text-btn" href="/companies?tab=printer">All printers <ArrowUpRight size={15} /></Link></div>
      <p className="muted small">Ranked by jobs completed on Printopia in the last 180 days, then average rating, then number of ratings.</p>
      {printers.length ? (
        <ol className="card ranked">{printers.map(({ org, jobs, rating, ratings, raters }, i) => (
          <li key={org.id}><span className="rank">{i + 1}</span><Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} /><span className="grow"><Link className="plain-link strong" href={`/companies/${org.slug}`}>{org.name}</Link><small className="muted">{org.location} · {org.services.slice(0, 3).join(", ")}</small></span><Reputation jobs={jobs} rating={rating} ratings={ratings} raters={raters} compact /></li>
        ))}</ol>
      ) : <Empty>No printing businesses yet.</Empty>}

      {featured.length ? (
        <>
          <div className="split section-heading"><h2>Featured businesses</h2><span className="tag">Featured · paid placement</span></div>
          <div className="chip-cards">{featured.map(({ org }) => <Link key={org.id} className="card chip-card" href={`/companies/${org.slug}`}><Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} /><span><b>{org.name}</b><small className="muted">{ACCOUNT[org.kind].short} · {org.location.split(",")[0]}</small></span></Link>)}</div>
        </>
      ) : null}

      {!showSupplierFirst ? <Section title="Supply requests from printers" href="/suppliers?tab=requests" rows={supply} empty="No open supply requests." viewer={viewer} saved={saved} /> : null}
      <Section title="Trade printing" href="/trade" rows={trade} empty="No trade printing requests open." viewer={viewer} saved={saved} />

      {suppliers.length ? (
        <>
          <div className="split section-heading"><h2>Suppliers</h2><Link className="text-btn" href="/companies?tab=supplier">All suppliers <ArrowUpRight size={15} /></Link></div>
          <div className="chip-cards">{suppliers.slice(0, 6).map(({ org }) => <Link key={org.id} className="card chip-card" href={`/companies/${org.slug}`}><Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} /><span><b>{org.name}</b><small className="muted">{ACCOUNT.supplier.short} · {org.location.split(",")[0]}</small></span></Link>)}</div>
        </>
      ) : null}

      <div className="split section-heading"><h2>From the feed</h2><Link className="text-btn" href="/feed">Open the feed <ArrowUpRight size={15} /></Link></div>
      {posts.length ? posts.map((p) => <PostCard key={p.post.id} p={p} viewer={viewer} saved={saved.has(p.post.id)} back="/" />) : <Empty>No posts yet.</Empty>}
    </>
  );
}

function Section({ title, href, rows, empty, viewer, saved }: { title: string; href: string; rows: Awaited<ReturnType<typeof listOpen>>; empty: string; viewer: Awaited<ReturnType<typeof viewerContext>>["viewer"]; saved: Set<string> }) {
  return (
    <>
      <div className="split section-heading"><h2>{title}</h2><Link className="text-btn" href={href}>See all <ArrowUpRight size={15} /></Link></div>
      {rows.length ? rows.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back="/" />) : <Empty>{empty}</Empty>}
    </>
  );
}
