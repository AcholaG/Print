import Link from "next/link";
import { Notice } from "@/components/ui";
import { ACCOUNT, CAN_POST, canPublish, hasListings, OPPORTUNITY, opportunityKinds } from "@/lib/accounts";
import { emailConfirmationRequired, requireSession } from "@/lib/auth";
import { listPosts } from "@/lib/data/feed";
import { listProducts } from "@/lib/data/misc";
import { bidsBy, isOpen, matchedFor, postedBy } from "@/lib/data/opportunities";
import { orgBySlug } from "@/lib/data/orgs";
import { formatDate, plural, today } from "@/lib/format";

/** Workspace overview: the Industrial Journal dashboard template, shaped for each account type. */
export default async function Overview({ searchParams }: { searchParams: Promise<{ welcome?: string; saved?: string; reset?: string; joined?: string }> }) {
  const s = await requireSession();
  const sp = await searchParams;
  const kind = s.org.kind;
  const bidKinds = opportunityKinds.filter((k) => OPPORTUNITY[k].bidders === kind);
  const [posted, sent, matched, me, posts, products] = await Promise.all([
    CAN_POST[kind].length ? postedBy(s.org.id) : [], bidKinds.length ? bidsBy(s.org.id) : [], matchedFor(s.org.id, bidKinds, 6),
    orgBySlug(s.org.slug), canPublish(kind) ? listPosts({ orgId: s.org.id, limit: 50 }) : [], hasListings(kind) ? listProducts({ orgId: s.org.id }) : [],
  ]);
  const openPosted = posted.filter((p) => isOpen(p.op) || p.op.status === "closed");
  const received = openPosted.reduce((n, p) => n + p.bids, 0);
  const won = sent.filter((b) => b.bid.status === "awarded").length;
  const live = sent.filter((b) => b.bid.status === "submitted").length;
  const t = today();
  const in3 = new Date(Date.parse(t) + 3 * 86400000).toISOString().slice(0, 10);
  const profileDone = s.org.description.length > 20 && (kind === "individual" || kind === "corporate" || s.org.categories.length > 0 || s.org.services.length > 0);

  const attention: { text: string; area: string; href: string; warn?: boolean }[] = [];
  for (const p of openPosted) if (p.bids && p.op.status !== "awarded") attention.push({ text: `${plural(p.bids, "quotation")} to compare on “${p.op.title}”`, area: "Award", href: `/workspace/requests/${p.op.id}`, warn: true });
  const closing = posted.filter((p) => isOpen(p.op) && p.op.closesOn <= in3);
  if (closing.length) attention.push({ text: `${plural(closing.length, "request")} closing within three days`, area: "Deadline", href: "/workspace/requests" });
  const invitations = matched.filter((m) => m.invited);
  for (const m of invitations) attention.push({ text: `${m.owner.name} invited you to bid on “${m.op.title}”`, area: "Invitation", href: `/opportunities/${m.op.id}`, warn: true });
  const soon = matched.filter((m) => m.op.closesOn <= in3);
  if (soon.length) attention.push({ text: `${plural(soon.length, "opportunity", "opportunities")} you could ${kind === "supplier" ? "quote" : "bid"} on close within three days`, area: "Win work", href: `/opportunities/${soon[0].op.id}` });
  for (const p of posted.filter((p) => p.op.status === "awarded" && !p.op.completedAt)) attention.push({ text: `Mark “${p.op.title}” completed when the work is delivered`, area: "Delivery", href: `/workspace/requests/${p.op.id}` });
  for (const p of posted.filter((p) => p.op.completedAt && !p.reviewed)) attention.push({ text: `Rate the business that delivered “${p.op.title}”`, area: "Review", href: `/workspace/requests/${p.op.id}#review`, warn: true });
  if (!s.user.emailVerifiedAt && emailConfirmationRequired()) attention.push({ text: "Confirm your email address to post and bid", area: "Account", href: "/workspace/account", warn: true });
  if (!profileDone) attention.push({ text: "Complete your profile so others know who you are", area: "Profile", href: "/workspace/profile" });

  const steps = [
    { done: profileDone, text: kind === "individual" ? "Add a short description" : "Describe your business and services", href: "/workspace/profile" },
    ...(emailConfirmationRequired() ? [{ done: !!s.user.emailVerifiedAt, text: "Confirm your email address", href: "/workspace/account" }] : []),
    ...(canPublish(kind) ? [{ done: posts.length > 0, text: kind === "corporate" ? "Introduce your organization on the feed" : "Post your work or capacity on the feed", href: "/workspace/posts/new" }] : []),
    ...(CAN_POST[kind].length ? [{ done: posted.length > 0, text: `Post your first ${OPPORTUNITY[CAN_POST[kind][0]].label.toLowerCase()}`, href: "/workspace/requests/new" }] : []),
    ...(bidKinds.length ? [{ done: sent.length > 0, text: `Send your first ${kind === "supplier" ? "quotation" : "bid or quotation"}`, href: kind === "supplier" ? "/suppliers?tab=requests" : "/jobs" }] : []),
    ...(hasListings(kind) ? [{ done: products.length > 0, text: "List a product or service", href: "/workspace/listings/new" }] : []),
  ];
  const doneSteps = steps.filter((x) => x.done).length;

  const kpis = [
    ...(CAN_POST[kind].length ? [{ label: kind === "corporate" ? "Open tenders and requests" : kind === "individual" ? "Open jobs" : "Open requests", value: openPosted.length, sub: `${plural(received, "quotation")} received`, href: "/workspace/requests", hot: received > 0 }] : []),
    ...(bidKinds.length ? [
      { label: "Opportunities for you", value: matched.length, sub: "open, not yet answered", href: kind === "supplier" ? "/suppliers?tab=requests" : "/jobs" },
      { label: "Bids in play", value: live, sub: "awaiting a decision", href: "/workspace/quotes" },
      { label: "Jobs completed", value: me?.jobs ?? 0, sub: `${plural(won, "contract")} won`, href: "/workspace/quotes" },
      { label: "Rating", value: me?.ratings ? `★ ${me.rating?.toFixed(1)}` : "—", sub: me?.ratings ? `${plural(me.ratings, "rating")} from ${plural(me.raters, "client")}` : "no ratings yet", href: `/companies/${s.org.slug}` },
    ] : []),
    ...(hasListings(kind) ? [{ label: "Listings", value: products.length, sub: "products and services", href: "/workspace/listings" }] : []),
    ...(canPublish(kind) ? [{ label: "Posts", value: posts.length, sub: "on the feed", href: `/companies/${s.org.slug}` }] : []),
  ].slice(0, 6);

  const create = CAN_POST[kind];
  return (
    <>
      {sp.welcome ? <Notice>Welcome to Printopia. Your {ACCOUNT[kind].label.toLowerCase()} account is ready.</Notice> : null}
      {sp.saved ? <Notice>Profile saved.</Notice> : null}
      {sp.reset ? <Notice>Password changed. You are signed in.</Notice> : null}
      {sp.joined ? <Notice>Welcome to {s.org.name}. You can now post, quote and message for the team.</Notice> : null}
      {sp.welcome && !s.user.emailVerifiedAt && emailConfirmationRequired() ? <Notice tone="warn">We sent a confirmation link to {s.user.email}. Confirm it to post and quote.</Notice> : null}
      <header className="ws-hero">
        <div>
          <span className="label">{ACCOUNT[kind].label} · {ACCOUNT[kind].portal}</span>
          <h1>{s.org.name}</h1>
          <p>{s.org.location} · signed in as {s.user.name}</p>
          <ul className="ws-chips">
            <li className={profileDone ? "on" : ""}>{profileDone ? "Profile complete" : "Profile incomplete"}</li>
            {kind !== "individual" ? <li className={s.org.verifiedAt ? "on" : ""}>{s.org.verifiedAt ? "✓ Verified" : "Not verified"}</li> : null}
          </ul>
        </div>
        <div className="ws-actions">
          {create.map((k, i) => <Link key={k} className={i ? "btn ghost" : "btn"} href={`/workspace/requests/new?kind=${OPPORTUNITY[k].param}`}>Post {OPPORTUNITY[k].label.toLowerCase()}</Link>)}
          {kind === "supplier" ? <Link className="btn" href="/suppliers?tab=requests">Find supply requests</Link> : null}
          {kind === "printer" ? <Link className="btn ghost" href="/jobs">Find work</Link> : null}
          {canPublish(kind) ? <Link className="btn ghost" href="/workspace/posts/new">Create post</Link> : null}
        </div>
      </header>

      <ul className="ws-kpis">{kpis.map((k) => <li key={k.label} className={"hot" in k && k.hot ? "hot" : ""}><Link href={k.href}><span className="ws-kpi-label">{k.label}</span><b>{k.value.toLocaleString("en")}</b><span className="ws-kpi-sub">{k.sub}</span></Link></li>)}</ul>

      <div className="ws-grid">
        <div className="ws-col">
          <article className="ws-panel">
            <h2>Requires your attention</h2>
            {attention.length ? <ul className="ws-attention">{attention.map((a) => <li key={a.text} className={a.warn ? "warn" : ""}><Link href={a.href}>{a.text}</Link><span className="ws-tag">{a.area}</span></li>)}</ul>
              : <p className="muted">Nothing waiting. Quotations to compare and deadlines appear here.</p>}
          </article>
          {doneSteps < steps.length ? (
            <article className="ws-panel">
              <h2>Set up your workspace <span className="muted">{doneSteps} of {steps.length}</span></h2>
              <div className="ws-progress" role="progressbar" aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={doneSteps}><span style={{ width: `${(doneSteps / steps.length) * 100}%` }} /></div>
              <ul className="ws-steps">{steps.map((x) => <li key={x.text} className={x.done ? "done" : ""}>{x.done ? x.text : <Link href={x.href}>{x.text}</Link>}</li>)}</ul>
            </article>
          ) : null}
        </div>
        <div className="ws-col">
          {bidKinds.length ? (
            <article className="ws-panel">
              <h2>Opportunities for you</h2>
              {matched.length ? <ul className="ws-list">{matched.map(({ op, owner, invited }) => <li key={op.id}><Link href={`/opportunities/${op.id}`}>{op.title}</Link>{invited ? <span className="tag">Invited</span> : null}<span className="muted">{OPPORTUNITY[op.kind].label} · {owner.name} · closes {formatDate(op.closesOn)}</span></li>)}</ul>
                : <p className="muted">Nothing open that you have not answered.</p>}
            </article>
          ) : null}
          {CAN_POST[kind].length ? (
            <article className="ws-panel">
              <h2>{kind === "individual" ? "Your print jobs" : "Your requests"}</h2>
              {posted.length ? <ul className="ws-list">{posted.slice(0, 5).map(({ op, bids }) => <li key={op.id}><Link href={`/workspace/requests/${op.id}`}>{op.title}</Link><span className="muted">{OPPORTUNITY[op.kind].label} · {plural(bids, "quotation")} · {op.completedAt ? "completed" : op.status === "awarded" ? "awarded" : isOpen(op) ? `closes ${formatDate(op.closesOn)}` : "closed"}</span></li>)}</ul>
                : <p className="muted">Nothing posted yet. <Link href="/workspace/requests/new">Post your first</Link>: describe it once and compare quotations side by side.</p>}
            </article>
          ) : null}
        </div>
      </div>
    </>
  );
}
