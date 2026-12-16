import Link from "next/link";
import { ChevronRight, Layers, MessageCircle, Send, ThumbsUp } from "lucide-react";
import { Avatar } from "@/components/ui";
import { FollowButton, SaveButton } from "./Buttons";
import { addComment, toggleReaction } from "@/app/actions/network";
import { ACCOUNT, OPPORTUNITY, POST_KINDS, type OrgKind } from "@/lib/accounts";
import { formatDate, money, plural, timeAgo } from "@/lib/format";
import type { FeedPost } from "@/lib/data/feed";

type Viewer = { orgId: string; kind: OrgKind } | null;

export function PostCard({ p, viewer, saved, back }: { p: FeedPost; viewer: Viewer; saved: boolean; back: string }) {
  return (
    <article className="card post">
      <div className="post-head">
        <Avatar name={p.author.name} kind={p.author.kind} />
        <div className="grow"><Link className="plain-link strong" href={`/companies/${p.author.slug}`}>{p.author.name}</Link><div className="muted small">{ACCOUNT[p.author.kind].short} · {p.author.location} · {timeAgo(p.post.createdAt)}</div></div>
        <span className="tag">{POST_KINDS[p.post.kind]}</span>
      </div>
      <p className="post-body">{p.post.body}</p>
      {p.post.kind === "portfolio" ? <div className="portfolio-art" aria-hidden="true"><div className="art-box one" /><div className="art-box two" /><div className="art-box three" /><span>Portfolio · photos come with media storage</span></div> : null}
      <div className="split small muted"><span>{plural(p.reactions, "reaction")}</span><span>{plural(p.comments.length, "comment")}</span></div>
      {viewer ? (
        <div className="post-actions">
          <form action={toggleReaction}><input type="hidden" name="postId" value={p.post.id} /><input type="hidden" name="back" value={back} /><button className={p.liked ? "active-text" : ""} aria-pressed={p.liked}><ThumbsUp size={17} /> Like</button></form>
          <a href={`#c-${p.post.id}`}><MessageCircle size={17} /> Comment</a>
          <SaveButton type="post" id={p.post.id} saved={saved} back={back} label />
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

type OppRow = { op: { id: string; title: string; kind: keyof typeof OPPORTUNITY; orgId: string; location: string; specifications: string; quantity: string; closesOn: string; budgetMinor: number | null; currency: string; status: string; source: string }; owner: { name: string; slug: string } };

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
        <span className="small muted">{ACCOUNT[meta.bidders].plural} can {meta.bidLabel === "bid" ? "bid" : "quote"}</span>
        <Link className={mine ? "secondary" : "primary"} href={mine ? `/workspace/requests/${op.id}` : `/opportunities/${op.id}`}>{mine ? "Compare quotations" : "View"} <ChevronRight size={16} /></Link>
      </div>
    </article>
  );
}

type OrgRow = { org: { id: string; slug: string; name: string; kind: OrgKind; location: string; description: string; services: string[]; verifiedAt: Date | null }; followers: number; awards: number };

export function CompanyCard({ row: { org, followers, awards }, viewer, following, back }: { row: OrgRow; viewer: Viewer; following: boolean; back: string }) {
  return (
    <article className="card company">
      <div className="cover"><Layers size={54} /></div>
      <div className="company-body">
        <Avatar name={org.name} kind={org.kind} />
        <h3>{org.name}</h3>
        <p className="muted">{ACCOUNT[org.kind].label} · {org.location}</p>
        <p className="clamp">{org.description || "No description yet."}</p>
        <div className="chips">{org.services.slice(0, 4).map((s) => <span className="tag" key={s}>{s}</span>)}</div>
        <p className="muted small">{plural(followers, "follower")}{awards ? ` · ${plural(awards, "contract")} won on Print` : ""}</p>
        <div className="actions">
          <Link className="primary" href={`/companies/${org.slug}`}>View profile</Link>
          {viewer && viewer.orgId !== org.id ? <FollowButton orgId={org.id} following={following} back={back} /> : null}
        </div>
      </div>
    </article>
  );
}
