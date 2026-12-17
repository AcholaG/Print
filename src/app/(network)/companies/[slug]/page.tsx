import { categoryBySlug } from "@/lib/categories";
import { canShortlist, isShortlisted, shortlistable } from "@/lib/data/shortlists";
import { toggleShortlist } from "@/app/actions/procurement";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { after } from "next/server";
import { countProfileView, isBot } from "@/lib/data/stats";
import type { Metadata } from "next";
import { Building2, Globe, MapPin, MessageSquare, Phone } from "lucide-react";
import { Avatar, Empty, Notice, Reputation } from "@/components/ui";
import { ReportButton } from "@/components/network/Buttons";
import { OpportunityCard, PostCard } from "@/components/network/Cards";
import { ACCOUNT } from "@/lib/accounts";
import { listPosts } from "@/lib/data/feed";
import { listOpen } from "@/lib/data/opportunities";
import { listServices, listStore } from "@/lib/catalog/data";
import { ProductCard, ServiceCard } from "@/components/catalog/Cards";
import { orgBySlug, reviewsOf } from "@/lib/data/orgs";
import { formatDate } from "@/lib/format";
import { logoUrl } from "@/lib/media-url";
import { viewerContext } from "@/lib/viewer";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const row = await orgBySlug((await params).slug);
  return row ? { title: `${row.org.name} | Printopia`, description: row.org.description.slice(0, 160), robots: row.org.kind === "individual" ? { index: false } : undefined } : {};
}

export default async function CompanyPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ reported?: string; shortlist?: string }> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const row = await orgBySlug(slug);
  if (!row) notFound();
  const { org, ...rep } = row;
  const { s, viewer, saved } = await viewerContext();
  if (org.suspendedAt && s?.org.id !== org.id && !s?.user.isAdmin) notFound();
  if (s?.org.id !== org.id && (org.kind === "printer" || org.kind === "supplier")) {
    const ua = (await headers()).get("user-agent");
    if (!isBot(ua)) after(() => countProfileView(org.id).catch(() => undefined));
  }
  const back = `/companies/${org.slug}`;
  const [posts, products, open, reviews, services] = await Promise.all([
    listPosts({ orgId: org.id, viewerUserId: s?.user.id, limit: 10 }), listStore({ orgId: org.id }),
    listOpen({ limit: 50 }).then((rows) => rows.filter((r) => r.op.orgId === org.id)),
    org.kind === "printer" || org.kind === "supplier" ? reviewsOf(org.id) : [],
    org.kind === "printer" ? listServices({ orgId: org.id }) : [],
  ]);
  const shortlistMode = s && s.org.id !== org.id && canShortlist(s.org.kind) && shortlistable(org.kind);
  const onShortlist = shortlistMode ? await isShortlisted(s.org.id, org.id) : false;
  return (
    <>
      {sp.reported ? <Notice>Thank you. Printopia staff will review your report.</Notice> : null}
      {sp.shortlist && shortlistMode ? <Notice>{onShortlist ? <>Added to your shortlist. You can invite it to invite-only tenders. <Link href="/workspace/shortlist">See your shortlist</Link></> : "Removed from your shortlist."}</Notice> : null}
      {org.suspendedAt ? <Notice tone="warn">This account is suspended and hidden from the network.</Notice> : null}
      <p className="crumbs"><Link href="/companies">Company directory</Link> / {org.name}</p>
      <article className="card portal">
        <div className="portal-cover"><Building2 size={84} /></div>
        <div className="portal-body">
          <Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} />
          <h1 className="detail-title">{org.name}</h1>
          <p className="muted">{ACCOUNT[org.kind].label} · <MapPin size={14} /> {org.location}{org.source === "industrial_journal" ? " · Industrial Journal member" : ""}</p>
          {org.description ? <p className="pre">{org.description}</p> : null}
          <div className="chips">{org.categories.map(categoryBySlug).map((c) => c ? <Link className="tag" key={c.slug} href={`/companies?cat=${c.slug}`}>{c.label}</Link> : null)}{org.services.map((x) => <span className="tag" key={x}>{x}</span>)}</div>
          {org.kind === "printer" || org.kind === "supplier" ? <Reputation {...rep} /> : null}
          <p className="muted small">{org.verifiedAt ? `Business verified by Printopia on ${formatDate(org.verifiedAt)}` : "Business not verified yet"}</p>
          <p className="contact-line">
            {org.website ? <a href={org.website} rel="nofollow noopener" target="_blank"><Globe size={14} /> Website</a> : null}
            {org.phone ? <a href={`tel:${org.phone}`}><Phone size={14} /> {org.phone}</a> : null}
          </p>
          {viewer && viewer.orgId !== org.id ? (
            <div className="actions">
              <Link className="primary" href={`/messages?to=${org.id}`}>Message <MessageSquare size={17} /></Link>
              {shortlistMode ? (
                <form action={toggleShortlist}>
                  <input type="hidden" name="orgId" value={org.id} /><input type="hidden" name="back" value={`${back}?shortlist=1`} />
                  {onShortlist ? <><input type="hidden" name="remove" value="1" /><button className="secondary">On your shortlist ✓ · Remove</button></> : <button className="secondary">Add to shortlist</button>}
                </form>
              ) : null}
              <ReportButton type="organization" id={org.id} back={back} />
            </div>
          ) : viewer ? <Link className="secondary fit" href="/workspace/profile">Edit your profile</Link> : <p className="muted small"><Link href="/sign-in">Sign in</Link> to message this business.</p>}
        </div>
      </article>
      {open.length ? <><h2 className="section-heading">Open opportunities</h2>{open.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back={back} />)}</> : null}
      {services.length || (org.kind === "printer" && viewer?.orgId === org.id) ? (
        <section id="services" className="company-listings">
          <div className="split section-heading">
            <h2>Services and prices</h2>
            {viewer?.orgId === org.id ? <Link className="secondary" href="/workspace/services">Manage services</Link> : null}
          </div>
          {services.length ? <div className="buy-grid">{services.map((row) => <ServiceCard key={row.service.id} row={row} showSeller={false} />)}</div> : <Empty>No priced services yet.</Empty>}
        </section>
      ) : null}
      {products.length || org.kind === "supplier" ? (
        <section id={org.kind === "supplier" ? "store" : undefined} className="company-listings">
          <div className="split section-heading">
            <h2>{org.kind === "supplier" ? "Store" : "Products and services"}</h2>
            {org.kind === "supplier" && viewer?.orgId === org.id ? <Link className="secondary" href="/workspace/listings">Manage Store</Link> : null}
          </div>
          {products.length ? <div className="buy-grid">{products.map((row) => <ProductCard key={row.product.id} row={row} showSeller={false} />)}</div> : <Empty>No listings yet.</Empty>}
        </section>
      ) : null}
      {reviews.length ? (
        <>
          <h2 className="section-heading">Reviews</h2>
          <section className="card side-card">{reviews.map(({ review: r, reviewer, job }) => (
            <div className="review" key={r.id}>
              <p><span className="stars" aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span> <b>{reviewer.name}</b> <span className="muted small">· {job} · {formatDate(r.createdAt)}</span></p>
              {r.body ? <p className="pre">{r.body}</p> : null}
              {viewer && viewer.orgId === org.id ? <ReportButton type="review" id={r.id} back={back} /> : null}
            </div>
          ))}</section>
        </>
      ) : null}
      {org.kind !== "individual" ? <><h2 className="section-heading">{org.kind === "printer" ? "Portfolio and updates" : "Posts"}</h2>{posts.length ? posts.map((p) => <PostCard key={p.post.id} p={p} viewer={viewer} saved={saved.has(p.post.id)} back={back} />) : <Empty>No posts yet.</Empty>}</> : null}
    </>
  );
}
