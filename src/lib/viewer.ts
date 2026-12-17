import "server-only";
import { getSession } from "@/lib/auth";
import { savedIds } from "@/lib/data/feed";

/** The signed-in organization plus what it has saved, for rendering cards. */
export async function viewerContext() {
  const s = await getSession();
  if (!s) return { s: null, viewer: null, saved: new Set<string>() };
  const saved = await savedIds(s.user.id);
  return { s, viewer: { orgId: s.org.id, kind: s.org.kind }, saved: new Set([...saved.posts, ...saved.opportunities]) };
}

export type Search = Promise<{ q?: string; in?: string; tab?: string; audience?: string; to?: string; sent?: string; next?: string; type?: string; intent?: string; reported?: string; cat?: string; shortlist?: string }>;
export const clean = (v?: string) => (v ?? "").trim().slice(0, 100) || undefined;
