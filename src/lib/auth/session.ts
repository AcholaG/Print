import "server-only";
import { cookies, headers } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import { hashToken, newToken } from "./token";

const COOKIE = "print_session";
const DAYS = 30;
const APP_DAYS = 90;

export async function createSession(userId: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAYS * 86400000);
  await db.insert(schema.sessions).values({ tokenHash: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
}

/** A session for the Printopia app: the token is returned once and sent back as "Authorization: Bearer <token>". */
export async function createAppSession(userId: string, device: string) {
  const token = newToken();
  const expiresAt = new Date(Date.now() + APP_DAYS * 86400000);
  await db.insert(schema.sessions).values({ tokenHash: hashToken(token), userId, expiresAt, client: "mobile", device: device.slice(0, 120) });
  return { token, expiresAt };
}

/** The bearer token of this request, if any (the app). Browsers never send one, so cookies stay the web's only way in. */
async function bearerToken() {
  const h = (await headers()).get("authorization") ?? "";
  const m = /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(h.trim());
  return m?.[1] ?? null;
}

/** Sign the app out: delete the session its bearer token belongs to. */
export async function deleteAppSession() {
  const token = await bearerToken();
  if (token) await db.delete(schema.sessions).where(and(eq(schema.sessions.tokenHash, hashToken(token)), eq(schema.sessions.client, "mobile")));
}

export async function deleteSession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, hashToken(token)));
  store.delete(COOKIE);
}

/** The signed-in user and the organization they act for, in one query. */
export async function readSession() {
  const token = (await bearerToken()) ?? (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [row] = await db
    .select({ user: { id: schema.users.id, name: schema.users.name, email: schema.users.email, isAdmin: schema.users.isAdmin, emailVerifiedAt: schema.users.emailVerifiedAt, mustChangePassword: schema.users.mustChangePassword, termsVersion: schema.users.termsVersion }, org: schema.organizations, role: schema.memberships.role })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .innerJoin(schema.memberships, eq(schema.memberships.userId, schema.users.id))
    .innerJoin(schema.organizations, eq(schema.organizations.id, schema.memberships.orgId))
    .where(and(eq(schema.sessions.tokenHash, hashToken(token)), gt(schema.sessions.expiresAt, new Date())))
    .orderBy(schema.memberships.createdAt)
    .limit(1);
  return row ?? null;
}
