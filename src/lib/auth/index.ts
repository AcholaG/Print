import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { readSession } from "./session";
import type { OrgKind } from "@/lib/accounts";
import { TERMS_VERSION } from "@/lib/legal";

export type Session = NonNullable<Awaited<ReturnType<typeof readSession>>>;

// Read once per request, however many components ask.
export const getSession = cache(readSession);

export async function requireSession(): Promise<Session> {
  const s = await requireSignedIn();
  // An account created with a temporary password can do nothing else until its owner chooses a new one.
  if (s.user.mustChangePassword) redirect("/set-password");
  // Everyone must have accepted the current Terms of use and Privacy policy (recorded per version).
  if (s.user.termsVersion !== TERMS_VERSION) redirect("/accept-terms");
  return s;
}

/** Signed in, even if a new password is still owed. Only for the password change itself. */
export async function requireSignedIn(): Promise<Session> {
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

/** Printopia staff only (users.is_admin, granted with `npm run admin:grant -- <email>`). Everyone else gets a 404. */
export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (!s.user.isAdmin) notFound();
  return s;
}

/**
 * Whether posting, quoting, messaging, inviting and buying need a confirmed email. Turn it off
 * (REQUIRE_EMAIL_CONFIRMATION=0) only while no real email can be sent; notifications still go only to confirmed addresses.
 */
export const emailConfirmationRequired = () => process.env.REQUIRE_EMAIL_CONFIRMATION !== "0";
export const emailOk = (s: Session) => !!s.user.emailVerifiedAt || !emailConfirmationRequired();
