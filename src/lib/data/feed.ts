import "server-only";
import { and, desc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PostKind } from "@/lib/accounts";

const p = schema.posts;
const org = schema.organizations;

export async function listPosts({ q, kind, orgId, viewerUserId, ids, limit = 30 }: { q?: string; kind?: PostKind; orgId?: string; viewerUserId?: string | null; ids?: string[]; limit?: number }) {
  if (ids && !ids.length) return [];
  const liked = viewerUserId
    ? sql<boolean>`exists (select 1 from post_reactions r where r.post_id = "posts"."id" and r.user_id = ${viewerUserId})`
    : sql<boolean>`false`;
  const rows = await db.select({
    post: p, author: { id: org.id, name: org.name, slug: org.slug, kind: org.kind, location: org.location, logoKey: org.logoKey },
    reactions: sql<number>`(select count(*)::int from post_reactions r where r.post_id = "posts"."id")`, liked,
  }).from(p).innerJoin(org, eq(org.id, p.orgId))
    .where(and(isNull(p.hiddenAt), isNull(org.suspendedAt), kind ? eq(p.kind, kind) : undefined, orgId ? eq(p.orgId, orgId) : undefined, ids ? inArray(p.id, ids) : undefined,
      q ? or(ilike(p.body, `%${q}%`), ilike(org.name, `%${q}%`)) : undefined))
    .orderBy(desc(p.createdAt)).limit(limit);
  if (!rows.length) return [];
  // All comments for these posts in one query.
  const comments = await db.select({ c: schema.postComments, by: { name: org.name, slug: org.slug } }).from(schema.postComments)
    .innerJoin(org, eq(org.id, schema.postComments.orgId)).where(inArray(schema.postComments.postId, rows.map((r) => r.post.id))).orderBy(schema.postComments.createdAt);
  return rows.map((r) => ({ ...r, comments: comments.filter((c) => c.c.postId === r.post.id) }));
}
export type FeedPost = Awaited<ReturnType<typeof listPosts>>[number];

export async function savedIds(userId: string) {
  const rows = await db.select({ type: schema.savedItems.itemType, id: schema.savedItems.itemId }).from(schema.savedItems).where(eq(schema.savedItems.userId, userId));
  return { posts: rows.filter((r) => r.type === "post").map((r) => r.id), opportunities: rows.filter((r) => r.type === "opportunity").map((r) => r.id) };
}
