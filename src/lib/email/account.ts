import "server-only";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashToken, newToken } from "@/lib/auth/token";
import { appUrl, layout, sendEmail } from "./index";

type Purpose = "verify_email" | "reset_password";
const TTL: Record<Purpose, number> = { verify_email: 3 * 86400_000, reset_password: 3600_000 };

/** Issue a single-use token. Older unused tokens for the same purpose stop working. */
async function issue(userId: string, purpose: Purpose) {
  const token = newToken();
  await db.update(schema.emailTokens).set({ usedAt: new Date() })
    .where(and(eq(schema.emailTokens.userId, userId), eq(schema.emailTokens.purpose, purpose), isNull(schema.emailTokens.usedAt)));
  await db.insert(schema.emailTokens).values({ tokenHash: hashToken(token), userId, purpose, expiresAt: new Date(Date.now() + TTL[purpose]) });
  return token;
}

/** True if a token for this purpose was issued in the last minute (simple resend throttle). */
export async function recentlySent(userId: string, purpose: Purpose) {
  const [row] = await db.select({ x: sql`1` }).from(schema.emailTokens)
    .where(and(eq(schema.emailTokens.userId, userId), eq(schema.emailTokens.purpose, purpose), gt(schema.emailTokens.createdAt, new Date(Date.now() - 60_000)))).limit(1);
  return !!row;
}

/** Use a token once: the conditional update is the claim. Returns the user id, or null. */
export async function consumeToken(token: string, purpose: Purpose) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const [row] = await db.update(schema.emailTokens).set({ usedAt: new Date() })
    .where(and(eq(schema.emailTokens.tokenHash, hashToken(token)), eq(schema.emailTokens.purpose, purpose), isNull(schema.emailTokens.usedAt), gt(schema.emailTokens.expiresAt, new Date())))
    .returning({ userId: schema.emailTokens.userId });
  return row?.userId ?? null;
}

/** Check a token without using it (to decide whether to show the reset form). */
export async function tokenValid(token: string, purpose: Purpose) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return false;
  const [row] = await db.select({ x: sql`1` }).from(schema.emailTokens)
    .where(and(eq(schema.emailTokens.tokenHash, hashToken(token)), eq(schema.emailTokens.purpose, purpose), isNull(schema.emailTokens.usedAt), gt(schema.emailTokens.expiresAt, new Date()))).limit(1);
  return !!row;
}

export async function sendVerification(user: { id: string; email: string; name: string }) {
  const token = await issue(user.id, "verify_email");
  const url = appUrl(`/verify-email?token=${token}`);
  const { html, text } = layout({
    heading: "Confirm your email address",
    lines: [`Hello ${user.name},`, "Confirm this address to post jobs and tenders, send quotations and receive notifications. The link works for three days."],
    button: { label: "Confirm email address", url },
    footer: "If you did not create an account, ignore this email.",
  });
  await sendEmail({ to: [user.email], subject: "Confirm your email address", html, text });
}

export async function sendPasswordReset(user: { id: string; email: string; name: string }) {
  const token = await issue(user.id, "reset_password");
  const url = appUrl(`/reset-password?token=${token}`);
  const { html, text } = layout({
    heading: "Reset your password",
    lines: [`Hello ${user.name},`, "Someone asked to reset the password for this account. The link works for one hour and only once."],
    button: { label: "Choose a new password", url },
    footer: "If you did not ask for this, ignore this email; your password stays the same.",
  });
  await sendEmail({ to: [user.email], subject: "Reset your password", html, text });
}
