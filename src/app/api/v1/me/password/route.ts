import { and, eq, ne } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ApiError, apiSession, readJson, route } from "@/lib/api/http";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { hashToken } from "@/lib/auth/token";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

/** POST { current, password }: change the password; every other session (web and app) is signed out. */
export const POST = route(async (req) => {
  const s = await apiSession({ pending: true });
  const b = await readJson(req, z.object({ current: z.string().max(200), password: z.string().min(10, "Use at least 10 characters.").max(200) }));
  const [u] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, s.user.id)).limit(1);
  if (!u || !(await verifyPassword(b.current, u.hash))) throw new ApiError(422, "invalid", "That isn’t your current password.", { current: "That isn’t your current password." });
  if (await verifyPassword(b.password, u.hash)) throw new ApiError(422, "invalid", "Choose a password different from the current one.", { password: "Choose a different password." });
  await db.update(schema.users).set({ passwordHash: await hashPassword(b.password), mustChangePassword: false }).where(eq(schema.users.id, s.user.id));
  const token = (await headers()).get("authorization")?.replace(/^Bearer /, "") ?? "";
  await db.delete(schema.sessions).where(and(eq(schema.sessions.userId, s.user.id), ne(schema.sessions.tokenHash, hashToken(token))));
  return { ok: true };
});
