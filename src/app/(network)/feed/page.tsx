import Link from "next/link";
import type { Metadata } from "next";
import { Image as ImageIcon, Plus } from "lucide-react";
import { Avatar, Empty, Notice, PageIntro } from "@/components/ui";
import { OpportunityCard, PostCard } from "@/components/network/Cards";
import { Filters } from "@/components/network/Filters";
import { canPublish, POST_KINDS, type PostKind } from "@/lib/accounts";
import { listPosts } from "@/lib/data/feed";
import { listOpen } from "@/lib/data/opportunities";
import { clean, viewerContext, type Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Industry feed | Printopia" };

export default async function FeedPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const q = clean(sp.q);
  const kind = sp.tab && sp.tab in POST_KINDS ? (sp.tab as PostKind) : undefined;
  const { s, viewer, saved } = await viewerContext();
  const [posts, open] = await Promise.all([sp.tab === "opportunities" ? [] : listPosts({ q, kind, viewerUserId: s?.user.id }), sp.tab === "opportunities" || !sp.tab ? listOpen({ q, limit: sp.tab ? 30 : 1 }) : []]);
  const back = "/feed";
  const publisher = s && canPublish(s.org.kind);
  return (
    <>
      <PageIntro eyebrow="Industry feed" title="Industry feed" subtitle="Work, capacity, stock and news from across the industry." action={publisher ? <Link className="primary" href="/workspace/posts/new"><Plus size={18} />Create post</Link> : null} />
      {sp.reported ? <Notice>Thank you. Printopia staff will review your report.</Notice> : null}
      <Filters tabs={[{ value: "", label: "All" }, ...Object.entries(POST_KINDS).map(([value, label]) => ({ value, label })), { value: "opportunities", label: "Opportunities" }]} location={false} />
      {publisher && sp.tab !== "opportunities" ? (
        <div className="card composer">
          <Avatar name={s.org.name} kind={s.org.kind} />
          <Link className="composer-input" href="/workspace/posts/new">Share your work or industry update…</Link>
          <Link className="icon-btn" aria-label="Create portfolio post" href="/workspace/posts/new?kind=portfolio"><ImageIcon size={21} /></Link>
        </div>
      ) : null}
      {sp.tab === "opportunities" ? (open.length ? open.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back={back} />) : <Empty>No open opportunities.</Empty>) : (
        <>
          {posts.length ? posts.map((p) => <PostCard key={p.post.id} p={p} viewer={viewer} saved={saved.has(p.post.id)} back={back} />) : <Empty>No posts yet.</Empty>}
          {open.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved={saved.has(r.op.id)} back={back} />)}
        </>
      )}
    </>
  );
}
