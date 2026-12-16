import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { readSession } from "./session";
import type { OrgKind } from "@/lib/accounts";

export type Session = NonNullable<Awaited<ReturnType<typeof readSession>>>;

// Read once per request, however many components ask.
export const getSession = cache(readSession);

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/sign-in");
  return s;
}

/** Only for these account types; others go back to their workspace. */
export async function requireKind(...kinds: OrgKind[]): Promise<Session> {
  const s = await requireSession();
  if (!kinds.includes(s.org.kind)) redirect("/workspace");
  return s;
}
