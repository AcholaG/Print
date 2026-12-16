"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowUpRight, Image as ImageIcon, Package, Plus } from "lucide-react";
import { Avatar, Empty, Field, PageIntro, PreviewNote } from "@/components/ui";
import { CompanyCard } from "./CompanyCard";
import { Filters } from "./Filters";
import { OpportunityCard } from "./OpportunityCard";
import { PostCard } from "./PostCard";
import { companies, companyByName } from "@/lib/demo";
import { useFilters } from "@/lib/filters";
import { ME, money, uid, type OpportunityKind } from "@/lib/model";
import { kindParam } from "@/lib/routes";
import { update, useDemo, useToday } from "@/lib/store";

export function FeedView() {
  const data = useDemo();
  const { tab, match } = useFilters();
  const open = data.opportunities.filter((o) => o.status === "Open" && match(o.title, o.buyer, o.specifications, o.kind));
  const posts = data.posts.filter((p) => match(p.author, p.body, p.kind) && (tab === "All" || p.kind === tab));
  return (
    <>
      <PageIntro eyebrow="Industry feed" title="Industry feed" subtitle="The business of print, connected." action={<Link className="primary" href="/workspace/posts/new"><Plus size={18} />Create post</Link>} />
      <section className="hero">
        <div>
          <span className="hero-label">BUILT FOR THE PRINT INDUSTRY</span>
          <h2>Better connections.<br />Bigger opportunities.</h2>
          <p>Find customers, source materials and grow your production network across East Africa.</p>
          <Link className="hero-button" href="/jobs">Explore opportunities <ArrowUpRight size={17} /></Link>
        </div>
        <div className="hero-graphic" aria-hidden="true"><div className="orbit" /><div className="orbit second" /><div className="hero-icon"><Package size={63} strokeWidth={1.3} /></div><i /><i /><i /></div>
      </section>
      <Filters tabs={["All", "Update", "Portfolio", "Announcement", "Opportunities"]} location={false} />
      {tab !== "Opportunities" ? (
        <div className="card composer">
          <Avatar name={data.company.name} />
          <Link className="composer-input" href="/workspace/posts/new">Share your work or industry update…</Link>
          <Link className="icon-btn" aria-label="Create portfolio post" href="/workspace/posts/new?kind=Portfolio"><ImageIcon size={21} /></Link>
        </div>
      ) : null}
      {tab === "Opportunities" ? (open.length ? open.map((o) => <OpportunityCard key={o.id} opportunity={o} />) : <Empty>No open opportunities match.</Empty>) : (
        <>
          {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} />) : <Empty>No posts match.</Empty>}
          {tab === "All" ? open.slice(0, 1).map((o) => <OpportunityCard key={o.id} opportunity={o} />) : null}
        </>
      )}
    </>
  );
}

export function CompaniesView() {
  const data = useDemo();
  const { tab, match, inRegion } = useFilters();
  const list = companies.filter((c) => match(c.name, c.description, c.role, ...c.services) && inRegion(c.location) && (tab === "All" || c.role === tab));
  return (
    <>
      <PageIntro eyebrow="Company directory" title="Company directory" subtitle="Find your next business partner." action={<Link className="secondary" href="/workspace/profile">Your profile ({data.company.name})</Link>} />
      <Filters tabs={["All", "Printer", "Supplier", "Institution", "Creative", "Buyer"]} />
      <div className="company-grid">{list.length ? list.map((c) => <CompanyCard key={c.id} company={c} />) : <Empty>No matching companies.</Empty>}</div>
    </>
  );
}

const listCopy: Record<OpportunityKind, { title: string; subtitle: string; eyebrow: string }> = {
  "Print job": { title: "Print jobs", subtitle: "Discover print opportunities.", eyebrow: "Print jobs" },
  Tender: { title: "Tenders", subtitle: "Win institutional contracts. Private tenders posted on Print; public tenders are submitted through official channels.", eyebrow: "Tenders" },
  "Trade printing": { title: "Trade printing", subtitle: "Make production capacity work for you. Requests and quotations stay between the two companies.", eyebrow: "Trade printing" },
  "Supply request": { title: "Supply requests", subtitle: "Materials and equipment printers need now.", eyebrow: "Supply requests" },
};

export function OpportunityList({ kind }: { kind: OpportunityKind }) {
  const data = useDemo();
  const { match, inRegion } = useFilters();
  const list = data.opportunities.filter((o) => o.kind === kind && match(o.title, o.buyer, o.specifications) && inRegion(o.location));
  const copy = listCopy[kind];
  return (
    <>
      <PageIntro eyebrow={copy.eyebrow} title={copy.title} subtitle={copy.subtitle} action={<Link className="primary" href={`/workspace/requests/new?kind=${kindParam[kind]}`}><Plus size={18} />Post opportunity</Link>} />
      <Filters />
      {list.length ? list.map((o) => <OpportunityCard key={o.id} opportunity={o} />) : <Empty>No matching opportunities.</Empty>}
    </>
  );
}

export function SuppliersView() {
  const data = useDemo();
  const { tab, match, inRegion } = useFilters();
  const requests = data.opportunities.filter((o) => o.kind === "Supply request" && match(o.title, o.buyer, o.specifications) && inRegion(o.location));
  const products = data.products.filter((p) => match(p.title, p.supplier, p.category, p.description) && inRegion(p.location));
  return (
    <>
      <PageIntro eyebrow="Supplier marketplace" title="Supplier marketplace" subtitle="Source smarter. Produce better." action={<Link className="primary" href="/workspace/listings/new"><Plus size={18} />Add listing</Link>} />
      <Filters tabs={["All", "Supply requests", "Products"]} />
      {tab !== "Products" ? (
        <>
          <div className="split section-heading"><h2>Supply requests</h2><Link className="secondary" href="/workspace/requests/new?kind=supply"><Plus size={16} /> Request supplies</Link></div>
          {requests.length ? requests.map((o) => <OpportunityCard key={o.id} opportunity={o} />) : <Empty>No matching supply requests.</Empty>}
        </>
      ) : null}
      {tab !== "Supply requests" ? (
        <>
          <h2 className="section-heading">Products and services</h2>
          <div className="company-grid">
            {products.length ? products.map((p) => (
              <article className="card product" key={p.id}>
                <div className="product-icon"><Package size={34} /></div>
                <span className="tag">{p.category}</span>
                <h3>{p.title}</h3>
                <p className="muted">{p.supplierId === ME ? "Your listing" : <Link href={`/companies/${p.supplierId}`}>{p.supplier}</Link>} · {p.location}</p>
                <p>{p.description}</p>
                {p.supplierId !== ME ? <Link className="primary" href={`/messages?to=${encodeURIComponent(p.supplier)}`}>Request pricing</Link> : null}
              </article>
            )) : <Empty>No matching products.</Empty>}
          </div>
        </>
      ) : null}
    </>
  );
}

export function SavedView() {
  const data = useDemo();
  const { match } = useFilters();
  const posts = data.posts.filter((p) => data.saved.includes(p.id) && match(p.body, p.author));
  const opps = data.opportunities.filter((o) => data.saved.includes(o.id) && match(o.title, o.buyer, o.specifications));
  return (
    <>
      <PageIntro eyebrow="Saved" title="Saved" subtitle="Keep important opportunities close." />
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
      {opps.map((o) => <OpportunityCard key={o.id} opportunity={o} />)}
      {!posts.length && !opps.length ? <Empty>Save posts and opportunities to revisit them here.</Empty> : null}
    </>
  );
}

export function MessagesView() {
  const data = useDemo();
  const { match } = useFilters();
  const params = useSearchParams();
  const router = useRouter();
  const to = params.get("to") ?? "";
  const [body, setBody] = useState("");
  const recipients = Array.from(new Set([...companies.map((c) => c.name), ...data.opportunities.filter((o) => o.ownerId !== ME).map((o) => o.buyer)]));
  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const recipient = String(new FormData(e.currentTarget).get("recipient") ?? "");
    if (!recipient || !body.trim()) return;
    update((d) => ({ ...d, messages: [...d.messages, { id: uid(), recipient, body: body.trim() }] }));
    setBody("");
    router.replace("/messages", { scroll: false });
  }
  const list = data.messages.filter((m) => match(m.recipient, m.body));
  return (
    <>
      <PageIntro eyebrow="Messages" title="Messages" subtitle="Your business conversations." />
      <form className="card form padded" onSubmit={send} key={to}>
        <Field label="To">
          <select name="recipient" defaultValue={to} required>
            <option value="" disabled>Choose a company</option>
            {recipients.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Message"><textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} required /></Field>
        <PreviewNote>Messages are kept in this browser for the preview and are not delivered.</PreviewNote>
        <button className="primary" type="submit">Save message</button>
      </form>
      {list.length ? list.map((m) => {
        const c = companyByName(m.recipient);
        return (
          <article className="card product" key={m.id}>
            <b>To: {c ? <Link href={`/companies/${c.id}`}>{m.recipient}</Link> : m.recipient}</b>
            <p>{m.body}</p>
            <span className="tag">Local preview — not delivered</span>
          </article>
        );
      }) : <Empty>No messages yet.</Empty>}
    </>
  );
}

/** The public view of one opportunity. Quotations are private: you only ever see your own here. */
export function OpportunityView({ id }: { id: string }) {
  const data = useDemo();
  const today = useToday();
  const o = data.opportunities.find((x) => x.id === id);
  if (!o) return <Empty>This opportunity is not in the preview data. <Link href="/jobs">Browse print jobs</Link>.</Empty>;
  const mine = o.ownerId === ME;
  const myBid = data.bids.find((b) => b.opportunityId === o.id && b.bidderId === ME);
  const owner = companies.find((c) => c.id === o.ownerId);
  const closed = o.status !== "Open" || (today !== null && o.deadline < today);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!o) return;
    const f = new FormData(e.currentTarget);
    const price = Number(f.get("price"));
    const days = Number(f.get("days"));
    const details = String(f.get("details") ?? "").trim();
    if (!(price > 0) || !(days > 0) || !details) return;
    update((d) => ({ ...d, bids: [...d.bids, { id: uid(), opportunityId: o.id, bidderId: ME, bidder: d.company.name, price, currency: o.currency, leadTimeDays: days, details, status: "Submitted" }] }));
  }
  return (
    <>
      <p className="crumbs"><Link href={`/${o.kind === "Supply request" ? "suppliers?tab=Supply+requests" : o.kind === "Tender" ? "tenders" : o.kind === "Trade printing" ? "trade" : "jobs"}`}>{o.kind === "Supply request" ? "Supply requests" : o.kind === "Tender" ? "Tenders" : o.kind === "Trade printing" ? "Trade printing" : "Print jobs"}</Link> / {o.title}</p>
      <article className="card job">
        <span className="tag">{o.kind}</span>
        <h1 className="detail-title">{o.title}</h1>
        <p className="muted">{mine ? "Your request" : owner ? <Link href={`/companies/${owner.id}`}>{o.buyer}</Link> : o.buyer} · {o.location}</p>
        <p className="pre">{o.specifications}</p>
        <div className="job-meta">
          <span><b>Quantity</b>{o.quantity}</span>
          <span><b>Deadline</b>{o.deadline}</span>
          <span><b>Budget</b>{o.budget ? money(o.currency, o.budget) : "Request a quote"}</span>
        </div>
        <div className="split">
          <span className={`status ${closed ? "closed" : ""}`}>{o.status === "Open" && closed ? "Closed" : o.status}</span>
          {!mine ? <Link className="secondary" href={`/messages?to=${encodeURIComponent(o.buyer)}`}>Contact buyer</Link> : null}
        </div>
      </article>

      {mine ? (
        <div className="card padded"><p>This is your request. Quotations from bidders are private to you.</p><Link className="primary fit" href={`/workspace/requests/${o.id}`}>Compare quotations</Link></div>
      ) : myBid ? (
        <div className="card padded">
          <h2>Your quotation</h2>
          <p><b>{money(myBid.currency, myBid.price)}</b> · {myBid.leadTimeDays} days · <span className="tag">{myBid.status}</span></p>
          <p className="pre">{myBid.details}</p>
          <PreviewNote>Stored in this browser for the preview; not sent to the buyer. Other bidders cannot see it.</PreviewNote>
        </div>
      ) : closed ? (
        <Empty>This opportunity is no longer accepting quotations.</Empty>
      ) : (
        <form className="card form padded" onSubmit={submit}>
          <h2>Submit a quotation</h2>
          <PreviewNote>Demo only. This quotation is stored in your browser, not sent to the buyer. Do not enter confidential information.</PreviewNote>
          <div className="form-row">
            <Field label={`Quotation amount (${o.currency})`}><input name="price" type="number" min="1" step="1" required /></Field>
            <Field label="Lead time (days)"><input name="days" type="number" min="1" step="1" required /></Field>
          </div>
          <Field label="Specifications and terms"><textarea name="details" required rows={4} /></Field>
          <button className="primary" type="submit">Save quotation</button>
        </form>
      )}
    </>
  );
}
