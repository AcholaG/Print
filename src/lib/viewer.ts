import "server-only";
import { getSession } from "@/lib/auth";
import { savedIds } from "@/lib/data/feed";
import { followingIds } from "@/lib/data/orgs";

/** The signed-in organization plus what it has saved and follows, for rendering cards. */
export async function viewerContext() {
  const s = await getSession();
  if (!s) return { s: null, viewer: null, saved: new Set<string>(), following: new Set<string>() };
  const [saved, following] = await Promise.all([savedIds(s.user.id), followingIds(s.org.id)]);
  return { s, viewer: { orgId: s.org.id, kind: s.org.kind }, saved: new Set([...saved.posts, ...saved.opportunities]), following };
}

export type Search = Promise<{ q?: string; in?: string; tab?: string; to?: string; sent?: string; next?: string; type?: string }>;
export const clean = (v?: string) => (v ?? "").trim().slice(0, 100) || undefined;
