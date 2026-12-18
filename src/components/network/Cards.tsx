import { categoryLabels } from "@/lib/categories";
import Link from "next/link";
import { ChevronRight, Layers, MessageCircle, Send, ThumbsUp } from "lucide-react";
import { Avatar, Reputation } from "@/components/ui";
import { ReportButton, SaveButton } from "./Buttons";
import { addComment, toggleReaction } from "@/app/actions/network";
import { ACCOUNT, OPPORTUNITY, eligibleBidder, POST_KINDS, type OrgKind } from "@/lib/accounts";
import { formatDate, money, plural, timeAgo } from "@/lib/format";
import type { FeedPost } from "@/lib/data/feed";
import type { Reputation as Rep } from "@/lib/data/orgs";
import { logoUrl, mediaUrl } from "@/lib/media-url";

type Viewer = { orgId: string; kind: OrgKind } | null;

export function PostCard({ p, viewer, saved, back }: { p: FeedPost; viewer: Viewer; saved: boolean; back: string }) {
  return (
    <article className="card post">
      <div className="post-head">
        <Avatar name={p.author.name} kind={p.author.kind} src={logoUrl(p.author.logoKey)} />
        <div className="grow"><Link className="plain-link strong" href={`/companies/${p.author.slug}`}>{p.author.name}</Link><div className="muted small">{ACCOUNT[p.author.kind].short} · {p.author.location} · {timeAgo(p.post.createdAt)}</div></div>
        <span className="tag">{POST_KINDS[p.post.kind]}</span>
      </div>
      <p className="post-body">{p.post.body}</p>
      {p.post.imageKeys.length ? (
        <div className={`post-photos n${Math.min(p.post.imageKeys.length, 4)}`}>
          {p.post.imageKeys.slice(0, 4).map((k, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <a key={k} href={mediaUrl(k)!} target="_blank" rel="noopener"><img src={mediaUrl(k)!} alt={`Photo ${i + 1} of ${p.post.imageKeys.length} from ${p.author.name}`} loading="lazy" />{i === 3 && p.post.imageKeys.length > 4 ? <span className="more">+{p.post.imageKeys.length - 4}</span> : null}</a>
          ))}
        </div>
      ) : null}
      <div className="split small muted"><span>{plural(p.reactions, "reaction")}</span><span>{plural(p.comments.length, "comment")}</span></div>
      {viewer ? (
        <div className="post-actions">
          <form action={toggleReaction}><input type="hidden" name="postId" value={p.post.id} /><input type="hidden" name="back" value={back} /><button className={p.liked ? "active-text" : ""} aria-pressed={p.liked}><ThumbsUp size={17} /> Like</button></form>
          <a href={`#c-${p.post.id}`}><MessageCircle size={17} /> Comment</a>
          <SaveButton type="post" id={p.post.id} saved={saved} back={back} label />
          {viewer.orgId !== p.author.id ? <ReportButton type="post" id={p.post.id} back={back} /> : null}
        </div>
      ) : <p className="muted small"><Link href="/sign-in">Sign in</Link> to like, comment or save.</p>}
      {p.comments.length || viewer ? (
        <div className="comments" id={`c-${p.post.id}`}>
          {p.comments.map(({ c, by }) => <p key={c.id}><Link className="plain-link strong" href={`/companies/${by.slug}`}>{by.name}</Link> {c.body}</p>)}
          {viewer ? (
            <form className="inline-form" action={addComment}>
              <input type="hidden" name="postId" value={p.post.id} /><input type="hidden" name="back" value={back} />
              <input name="body" aria-label="Comment" placeholder="Write a comment" maxLength={1000} required />
              <button className="primary" type="submit"><Send size={16} /><span>Send</span></button>
            </form>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

type OppRow = { op: { id: string; title: string; kind: keyof typeof OPPORTUNITY; tenderAudience: "printer" | "supplier"; orgId: string; location: string; specifications: string; quantity: string; closesOn: string; budgetMinor: number | null; currency: string; status: string; source: string }; owner: { name: string; slug: string } };

export function OpportunityCard({ row: { op, owner }, viewer, saved, back }: { row: OppRow; viewer: Viewer; saved?: boolean; back: string }) {
  const mine = viewer?.orgId === op.orgId;
  const meta = OPPORTUNITY[op.kind];
  return (
    <article className="card job">
      <div className="split">
        <span className="tag">{meta.label}{op.source === "industrial_journal" ? " · via Industrial Journal" : ""}</span>
        {viewer ? <SaveButton type="opportunity" id={op.id} saved={!!saved} back={back} /> : null}
      </div>
      <h3><Link className="plain-link" href={`/opportunities/${op.id}`}>{op.title}</Link></h3>
      <p className="muted">{mine ? "Your request" : <Link href={`/companies/${owner.slug}`}>{owner.name}</Link>} · {op.location}</p>
      <p className="clamp">{op.specifications}</p>
      <div className="job-meta">
        <span><b>Quantity</b>{op.quantity}</span>
        <span><b>Closes</b>{formatDate(op.closesOn)}</span>
        <span><b>Budget</b>{op.budgetMinor ? money(op.currency, op.budgetMinor) : "Open to quotations"}</span>
      </div>
      <div className="split">
        <span className="small muted">{ACCOUNT[eligibleBidder(op.kind, op.tenderAudience)].plural} can {meta.bidLabel === "bid" ? "bid" : "quote"}</span>
        <Link className={mine ? "secondary" : "primary"} href={mine ? `/workspace/requests/${op.id}` : `/opportunities/${op.id}`}>{mine ? "Compare quotations" : "View"} <ChevronRight size={16} /></Link>
      </div>
    </article>
  );
}

type OrgRow = { org: { id: string; slug: string; name: string; kind: OrgKind; location: string; description: string; services: string[]; categories: string[]; verifiedAt: Date | null; logoKey: string | null } } & Rep;

export function CompanyCard({ row: { org, ...rep }, featured }: { row: OrgRow; featured?: boolean }) {
  const label = org.kind === "supplier" ? "View Store" : org.kind === "printer" ? "View Portfolio" : "View Profile";
  const href = `/companies/${org.slug}${org.kind === "supplier" ? "#store" : ""}`;
  return (
    <article className="card company">
      <div className="cover"><Layers size={54} /></div>
      <div className="company-body">
        <Avatar name={org.name} kind={org.kind} src={logoUrl(org.logoKey)} />
        <h3>{org.name}</h3>
        <p className="muted">{ACCOUNT[org.kind].label} · {org.location}{org.verifiedAt ? " · Verified" : ""}{featured ? " · Featured" : ""}</p>
        <p className="clamp">{org.description || "No description yet."}</p>
        <div className="chips">{[...categoryLabels(org.categories), ...org.services].slice(0, 4).map((s) => <span className="tag" key={s}>{s}</span>)}</div>
        <Reputation {...rep} />
        <div className="actions">
          <Link className="primary" href={href}>{label}</Link>
        </div>
      </div>
    </article>
  );
}
