"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { Field, PreviewNote } from "@/components/ui";
import { companies } from "@/lib/demo";
import { currencies, initials, kinds, ME, money, plural, postKinds, productCategories, regions, roles, uid, type Opportunity, type OpportunityKind, type PostKind, type Role } from "@/lib/model";
import { kindFromParam } from "@/lib/routes";
import { update, useDemo, useToday } from "@/lib/store";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function PageHead({ title, intro, action }: { title: string; intro?: string; action?: React.ReactNode }) {
  return (
    <div className="ws-pagehead">
      <div><h1 className="ws-title">{title}</h1>{intro ? <p className="ws-intro">{intro}</p> : null}</div>
      {action}
    </div>
  );
}

/** Workspace overview: the Industrial Journal dashboard template (hero, KPIs, attention list, set-up steps, modules). */
export function Overview() {
  const data = useDemo();
  const today = useToday();
  const mineAll = data.opportunities.filter((o) => o.ownerId === ME);
  const mine = mineAll.filter((o) => o.status === "Open");
  const received = data.bids.filter((b) => mine.some((o) => o.id === b.opportunityId) && b.status === "Submitted");
  const sent = data.bids.filter((b) => b.bidderId === ME);
  const listings = data.products.filter((p) => p.supplierId === ME);
  const posts = data.posts.filter((p) => p.authorId === ME);
  const profileDone = !!data.company.description && data.company.services.length > 0 && data.company.name !== "My workspace";
  const soon = (o: Opportunity) => today !== null && o.deadline >= today && Date.parse(o.deadline) - Date.parse(today) <= 3 * 86400000;
  const closingSoon = mine.filter(soon);
  const matched = data.opportunities.filter((o) => o.ownerId !== ME && o.status === "Open" && !sent.some((b) => b.opportunityId === o.id));

  const attention: { text: string; area: string; href: string; warn?: boolean }[] = [];
  for (const o of mine) {
    const n = received.filter((b) => b.opportunityId === o.id).length;
    if (n) attention.push({ text: `${plural(n, "quotation")} to compare on “${o.title}”`, area: "Buying", href: `/workspace/requests/${o.id}`, warn: true });
  }
  if (closingSoon.length) attention.push({ text: `${plural(closingSoon.length, "request")} closing within three days`, area: "Buying", href: "/workspace/requests" });
  if (!profileDone) attention.push({ text: "Complete your business profile so buyers know what you do", area: "Profile", href: "/workspace/profile" });

  const steps = [
    { done: profileDone, text: "Business name, description and services", href: "/workspace/profile" },
    { done: data.following.length >= 3, text: "Follow three companies", href: "/companies" },
    { done: posts.length > 0, text: "Share your first post or portfolio piece", href: "/workspace/posts/new" },
    { done: mineAll.length > 0, text: "Post a request for quotation", href: "/workspace/requests/new" },
    { done: sent.length > 0, text: "Send your first quotation", href: "/jobs" },
  ];
  const doneSteps = steps.filter((s) => s.done).length;

  const kpis = [
    { label: "Open requests", value: mine.length, sub: `${plural(received.length, "quotation")} received`, href: "/workspace/requests", hot: received.length > 0 },
    { label: "Quotations sent", value: sent.length, sub: `${sent.filter((b) => b.status === "Awarded").length} awarded`, href: "/workspace/quotes" },
    { label: "Open opportunities", value: matched.length, sub: "you have not quoted on", href: "/jobs" },
    { label: "Listings", value: listings.length, sub: "products and services", href: "/workspace/listings" },
    { label: "Posts", value: posts.length, sub: "on the industry feed", href: "/" },
    { label: "Following", value: data.following.length, sub: "companies", href: "/companies" },
  ];
  const modules = [
    { href: "/workspace/requests", name: "Requests", text: "Ask printers and suppliers to quote, compare price and lead time side by side, and award." },
    { href: "/workspace/quotes", name: "Quotations", text: "Every quotation you have sent and where it stands." },
    { href: "/jobs", name: "Print jobs", text: "Customer jobs open for quotation." },
    { href: "/tenders", name: "Tenders", text: "Private institutional tenders, and links to official public tenders." },
    { href: "/trade", name: "Trade printing", text: "Subcontract work or sell spare capacity to other printers, privately." },
    { href: "/suppliers", name: "Supplier marketplace", text: "Paper, boards, inks, machinery and technical services." },
    { href: "/workspace/listings", name: "Products and services", text: "What you sell, shown in the marketplace." },
    { href: "/workspace/profile", name: "Profile", text: "Your public business profile in the directory." },
  ];

  return (
    <>
      <header className="ws-hero">
        <div>
          <span className="label">{data.company.role} · Business workspace</span>
          <h1>{data.company.name}</h1>
          <p>{data.company.location}. Preview workspace: everything here is stored in this browser only.</p>
          <ul className="ws-chips">
            <li className={profileDone ? "on" : ""}>{profileDone ? "Profile complete" : "Profile incomplete"}</li>
            <li>Not verified</li>
            <li>Free preview</li>
          </ul>
        </div>
        <div className="ws-actions">
          <Link className="btn" href="/workspace/requests/new">New request</Link>
          <Link className="btn ghost" href="/workspace/posts/new">Create post</Link>
          <Link className="btn ghost" href="/jobs">Find work</Link>
        </div>
      </header>

      <ul className="ws-kpis">
        {kpis.map((k) => (
          <li key={k.label} className={k.hot ? "hot" : ""}>
            <Link href={k.href}><span className="ws-kpi-label">{k.label}</span><b>{k.value.toLocaleString("en")}</b><span className="ws-kpi-sub">{k.sub}</span></Link>
          </li>
        ))}
      </ul>

      <div className="ws-grid">
        <div className="ws-col">
          <article className="ws-panel">
            <h2>Requires your attention</h2>
            {attention.length ? (
              <ul className="ws-attention">{attention.map((a) => <li key={a.text} className={a.warn ? "warn" : ""}><Link href={a.href}>{a.text}</Link><span className="ws-tag">{a.area}</span></li>)}</ul>
            ) : <p className="muted">Nothing waiting. Quotations to compare and deadlines appear here.</p>}
          </article>
          {doneSteps < steps.length ? (
            <article className="ws-panel">
              <h2>Set up your workspace <span className="muted">{doneSteps} of {steps.length}</span></h2>
              <div className="ws-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneSteps}><span style={{ width: `${(doneSteps / steps.length) * 100}%` }} /></div>
              <ul className="ws-steps">{steps.map((s) => <li key={s.text} className={s.done ? "done" : ""}>{s.done ? s.text : <Link href={s.href}>{s.text}</Link>}</li>)}</ul>
            </article>
          ) : null}
        </div>
        <div className="ws-col">
          <article className="ws-panel">
            <h2>Opportunities for you</h2>
            {matched.length ? (
              <ul className="ws-list">{matched.slice(0, 5).map((o) => <li key={o.id}><Link href={`/opportunities/${o.id}`}>{o.title}</Link><span className="muted">{o.kind} · {o.buyer} · closes {o.deadline}</span></li>)}</ul>
            ) : <p className="muted">You have quoted on every open opportunity.</p>}
            <p className="ws-more"><Link href="/jobs">Print jobs</Link> · <Link href="/tenders">Tenders</Link> · <Link href="/trade">Trade printing</Link></p>
          </article>
          <article className="ws-panel">
            <h2>Company status</h2>
            <dl className="ws-status">
              <dt>Profile</dt><dd>{profileDone ? "Complete" : "Incomplete"} · <Link href="/workspace/profile">Edit</Link></dd>
              <dt>Verification</dt><dd>Not available in the preview</dd>
              <dt>Plan</dt><dd>Free preview</dd>
            </dl>
          </article>
        </div>
      </div>

      <h2 className="ws-h2">Workspace modules</h2>
      <ul className="ws-modules">{modules.map((m) => <li key={m.href}><Link href={m.href}><b>{m.name}</b><span>{m.text}</span></Link></li>)}</ul>
    </>
  );
}

export function ProfileForm() {
  const data = useDemo();
  const router = useRouter();
  const c = data.company;
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!text(f, "name")) return;
    update((d) => ({ ...d, company: { ...d.company, name: text(f, "name"), role: text(f, "role") as Role, location: text(f, "location"), description: text(f, "description"), services: text(f, "services").split(",").map((s) => s.trim()).filter(Boolean) } }));
    router.push("/workspace");
  }
  return (
    <>
      <PageHead title="Business profile" intro="How your business appears in the directory and on the feed." />
      <form className="form ws-panel" onSubmit={submit} key={c.name + c.description}>
        <Field label="Display or company name"><input name="name" defaultValue={c.name} required maxLength={100} /></Field>
        <Field label="Account type (preview only, not a permission)"><select name="role" defaultValue={c.role}>{roles.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Location"><select name="location" defaultValue={c.location}>{regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label="About"><textarea name="description" defaultValue={c.description} rows={3} maxLength={600} /></Field>
        <Field label="Services (comma separated)"><input name="services" defaultValue={c.services.join(", ")} /></Field>
        <button className="primary fit" type="submit">Save profile</button>
      </form>
      <p className="ws-initials muted small">Shown as <span className="avatar">{initials(c.name)}</span> until logos can be uploaded.</p>
    </>
  );
}

export function PostForm() {
  const router = useRouter();
  const params = useSearchParams();
  const kind = (postKinds as string[]).includes(params.get("kind") ?? "") ? params.get("kind")! : "Update";
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!text(f, "body")) return;
    update((d) => ({ ...d, posts: [{ id: uid(), authorId: ME, author: d.company.name, role: d.company.role, location: d.company.location, body: text(f, "body"), kind: text(f, "kind") as PostKind, likes: 0, comments: [], time: "Just now" }, ...d.posts] }));
    router.push("/");
  }
  return (
    <>
      <PageHead title="Create a post" intro="Share finished work, new equipment, spare capacity or industry news." />
      <form className="form ws-panel" onSubmit={submit}>
        <Field label="Post type"><select name="kind" defaultValue={kind}>{postKinds.map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Content"><textarea name="body" required maxLength={3000} rows={6} placeholder="Share your work, news or production capacity…" /></Field>
        <PreviewNote>Image uploads come with the real backend. Posts are stored in this browser.</PreviewNote>
        <button className="primary fit" type="submit">Publish post</button>
      </form>
    </>
  );
}

export function RequestForm() {
  const data = useDemo();
  const router = useRouter();
  const params = useSearchParams();
  const kind = kindFromParam[params.get("kind") ?? ""] ?? "Print job";
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!text(f, "title") || !text(f, "specifications") || !text(f, "quantity")) return;
    const id = uid();
    const budget = Number(text(f, "budget"));
    update((d) => ({ ...d, opportunities: [{ id, title: text(f, "title"), kind: text(f, "kind") as OpportunityKind, ownerId: ME, buyer: d.company.name, location: text(f, "location"), specifications: text(f, "specifications"), quantity: text(f, "quantity"), deadline: text(f, "deadline"), budget: budget > 0 ? budget : null, currency: text(f, "currency"), status: "Open" }, ...d.opportunities] }));
    router.push(`/workspace/requests/${id}`);
  }
  return (
    <>
      <p className="crumbs"><Link href="/workspace/requests">Requests and tenders</Link> / New</p>
      <PageHead title="New request" intro="Describe what you need once; printers and suppliers quote, and you compare their quotations side by side. Quotations are visible only to you." />
      <form className="form ws-panel" onSubmit={submit} key={kind}>
        <Field label="Type"><select name="kind" defaultValue={kind}>{kinds.map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Title"><input name="title" required maxLength={120} placeholder="e.g. 5,000 A4 company profiles" /></Field>
        <Field label="Specifications"><textarea name="specifications" required rows={5} placeholder="Size, pages, paper, colours, finishing, proofs, packing and delivery" /></Field>
        <div className="form-row">
          <Field label="Quantity"><input name="quantity" required placeholder="e.g. 5,000 copies" /></Field>
          <Field label="Delivery location"><select name="location" defaultValue={data.company.location}>{regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
        </div>
        <div className="form-row">
          <Field label="Currency"><select name="currency">{currencies.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Budget (optional)"><input name="budget" type="number" min="0" step="1" /></Field>
        </div>
        <Field label="Quotations close on"><input name="deadline" type="date" required /></Field>
        <button className="primary fit" type="submit">Post request</button>
      </form>
    </>
  );
}

export function Requests() {
  const data = useDemo();
  const mine = data.opportunities.filter((o) => o.ownerId === ME);
  return (
    <>
      <PageHead title="Requests and tenders" intro="Print jobs, private tenders, supply requests and trade printing you have posted. Each one lines up its quotations for you to compare; bidders never see each other’s prices." action={<Link className="btn" href="/workspace/requests/new">New request</Link>} />
      {mine.length ? (
        <div className="table-scroll">
          <table className="ws-table">
            <thead><tr><th scope="col">Request</th><th scope="col">Type</th><th scope="col">Status</th><th scope="col">Quotations</th><th scope="col">Closes</th></tr></thead>
            <tbody>{mine.map((o) => (
              <tr key={o.id}>
                <th scope="row"><Link href={`/workspace/requests/${o.id}`}>{o.title}</Link><br /><span className="muted small">{o.quantity} · {o.location}</span></th>
                <td>{o.kind}</td>
                <td><span className={`badge ${o.status === "Awarded" ? "ok" : o.status === "Open" ? "info" : ""}`}>{o.status}</span></td>
                <td>{data.bids.filter((b) => b.opportunityId === o.id).length}</td>
                <td>{o.deadline}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="muted">No requests yet. <Link href="/workspace/requests/new">Post your first</Link>.</p>}
    </>
  );
}

/** One of your requests: the Industrial Journal RFQ comparison template (price, lead time, award). */
export function RequestDetail({ id }: { id: string }) {
  const data = useDemo();
  const o = data.opportunities.find((x) => x.id === id && x.ownerId === ME);
  if (!o) return <><PageHead title="Request not found" /><p className="muted">This request is not one of yours in this browser. <Link href="/workspace/requests">Your requests</Link>.</p></>;
  const quotes = data.bids.filter((b) => b.opportunityId === o.id).sort((a, b) => a.price - b.price);
  const lowest = quotes[0]?.id;
  const fastest = [...quotes].sort((a, b) => a.leadTimeDays - b.leadTimeDays)[0]?.id;
  const average = quotes.length ? Math.round(quotes.reduce((s, b) => s + b.price, 0) / quotes.length) : 0;
  const spread = quotes.length ? quotes[quotes.length - 1].price - quotes[0].price : 0;
  const setStatus = (status: Opportunity["status"]) => update((d) => ({ ...d, opportunities: d.opportunities.map((x) => (x.id === o.id ? { ...x, status } : x)) }));
  function award(bidId: string) {
    if (!o) return;
    update((d) => ({
      ...d,
      opportunities: d.opportunities.map((x) => (x.id === o.id ? { ...x, status: "Awarded", awardedBidId: bidId } : x)),
      bids: d.bids.map((b) => (b.opportunityId === o.id ? { ...b, status: b.id === bidId ? "Awarded" : "Not selected" } : b)),
    }));
  }
  const bidder = (name: string, bidderId: string) => companies.some((c) => c.id === bidderId) ? <Link href={`/companies/${bidderId}`}>{name}</Link> : name;
  return (
    <>
      <p className="crumbs"><Link href="/workspace/requests">Requests and tenders</Link> / {o.title}</p>
      <PageHead title={o.title} intro={`${o.kind} · ${o.status} · closes ${o.deadline} · ${o.quantity} · deliver to ${o.location}${o.budget ? ` · budget ${money(o.currency, o.budget)}` : ""}`}
        action={o.status !== "Awarded" ? (
          <div className="inline-actions">
            {o.status === "Open" ? <button className="secondary" onClick={() => setStatus("Closed")}>Close to new quotations</button> : <button className="secondary" onClick={() => setStatus("Open")}>Reopen</button>}
            <Link className="secondary" href={`/opportunities/${o.id}`}>Public page</Link>
          </div>
        ) : <Link className="secondary" href={`/opportunities/${o.id}`}>Public page</Link>} />
      <p className="pre">{o.specifications}</p>

      <h2 className="ws-h2">Quotation comparison</h2>
      {quotes.length ? (
        <>
          <div className="table-scroll">
            <table className="ws-table ws-compare">
              <thead><tr><th scope="col">Bidder</th><th scope="col">Price</th><th scope="col">Lead time</th><th scope="col">Terms</th><th scope="col"><span className="vh">Award</span></th></tr></thead>
              <tbody>{quotes.map((b) => (
                <tr key={b.id} className={o.awardedBidId === b.id ? "won" : ""}>
                  <th scope="row">{bidder(b.bidder, b.bidderId)}{o.awardedBidId === b.id ? <> <span className="badge ok">Awarded</span></> : null}</th>
                  <td>{money(b.currency, b.price)}{b.id === lowest && quotes.length > 1 ? <> <span className="ws-flag">Lowest</span></> : null}</td>
                  <td>{plural(b.leadTimeDays, "day")}{b.id === fastest && quotes.length > 1 ? <> <span className="ws-flag">Fastest</span></> : null}</td>
                  <td className="pre small">{b.details}</td>
                  <td>{o.status !== "Awarded" ? <button className="primary small" onClick={() => award(b.id)}>Award</button> : null}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {quotes.length > 1 ? (
            <aside className="ws-insight">
              <b>Summary</b>
              <p>Average quotation {money(o.currency, average)}; the spread between highest and lowest is {money(o.currency, spread)}. Worked out from the quotations above; the decision is yours.</p>
            </aside>
          ) : null}
        </>
      ) : <p className="muted">No quotations yet. They appear here as printers and suppliers respond.</p>}
      <PreviewNote>Sample quotations from fictional companies. Awarding here only updates this browser.</PreviewNote>
    </>
  );
}

export function Quotes() {
  const data = useDemo();
  const sent = data.bids.filter((b) => b.bidderId === ME);
  return (
    <>
      <PageHead title="Quotations sent" intro="Quotations you have submitted. Each is visible only to you and the buyer." action={<Link className="btn" href="/jobs">Find print jobs</Link>} />
      {sent.length ? (
        <div className="table-scroll">
          <table className="ws-table">
            <thead><tr><th scope="col">Opportunity</th><th scope="col">Price</th><th scope="col">Lead time</th><th scope="col">Status</th></tr></thead>
            <tbody>{sent.map((b) => {
              const o = data.opportunities.find((x) => x.id === b.opportunityId);
              return (
                <tr key={b.id}>
                  <th scope="row">{o ? <Link href={`/opportunities/${o.id}`}>{o.title}</Link> : "Opportunity removed"}<br /><span className="muted small">{o?.buyer}</span></th>
                  <td>{money(b.currency, b.price)}</td>
                  <td>{plural(b.leadTimeDays, "day")}</td>
                  <td><span className={`badge ${b.status === "Awarded" ? "ok" : ""}`}>{b.status}</span></td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      ) : <p className="muted">No quotations yet. <Link href="/jobs">Browse print jobs</Link> to submit one.</p>}
    </>
  );
}

export function Listings() {
  const data = useDemo();
  const mine = data.products.filter((p) => p.supplierId === ME);
  return (
    <>
      <PageHead title="Products and services" intro="What you sell, shown in the supplier marketplace." action={<Link className="btn" href="/workspace/listings/new">Add listing</Link>} />
      {mine.length ? (
        <ul className="ws-list">{mine.map((p) => <li key={p.id}><b>{p.title}</b><span className="muted">{p.category} · {p.location}</span><span className="ws-list-text">{p.description}</span></li>)}</ul>
      ) : <p className="muted">No listings yet. <Link href="/workspace/listings/new">Add your first product or service</Link>.</p>}
    </>
  );
}

export function ListingForm() {
  const router = useRouter();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!text(f, "title") || !text(f, "description")) return;
    update((d) => ({ ...d, products: [{ id: uid(), supplierId: ME, supplier: d.company.name, title: text(f, "title"), category: text(f, "category"), location: d.company.location, description: text(f, "description") }, ...d.products] }));
    router.push("/workspace/listings");
  }
  return (
    <>
      <p className="crumbs"><Link href="/workspace/listings">Products and services</Link> / New</p>
      <PageHead title="Add a listing" />
      <form className="form ws-panel" onSubmit={submit}>
        <Field label="Product or service name"><input name="title" required maxLength={120} /></Field>
        <Field label="Category"><select name="category">{productCategories.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Description"><textarea name="description" required rows={4} maxLength={1000} /></Field>
        <button className="primary fit" type="submit">Save listing</button>
      </form>
    </>
  );
}
