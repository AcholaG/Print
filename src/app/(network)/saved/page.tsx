import type { Metadata } from "next";
import { Empty, PageIntro } from "@/components/ui";
import { OpportunityCard, PostCard } from "@/components/network/Cards";
import { requireSession } from "@/lib/auth";
import { listPosts, savedIds } from "@/lib/data/feed";
import { listOpen } from "@/lib/data/opportunities";
import { viewerContext } from "@/lib/viewer";

export const metadata: Metadata = { title: "Saved | Printopia", robots: { index: false } };

export default async function SavedPage() {
  const s = await requireSession();
  const ids = await savedIds(s.user.id);
  const [{ viewer, saved }, posts, open] = await Promise.all([viewerContext(), listPosts({ ids: ids.posts, viewerUserId: s.user.id }), ids.opportunities.length ? listOpen({ limit: 200 }) : []]);
  const opps = open.filter((r) => ids.opportunities.includes(r.op.id));
  return (
    <>
      <PageIntro eyebrow="Saved" title="Saved" subtitle="Posts and open opportunities you saved." />
      {opps.map((r) => <OpportunityCard key={r.op.id} row={r} viewer={viewer} saved back="/saved" />)}
      {posts.map((p) => <PostCard key={p.post.id} p={p} viewer={viewer} saved={saved.has(p.post.id)} back="/saved" />)}
      {!opps.length && !posts.length ? <Empty>Nothing saved yet. Saved opportunities disappear from here when they close.</Empty> : null}
    </>
  );
}
