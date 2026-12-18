import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { readJson, route } from "@/lib/api/http";
import { recentlySent, sendPasswordReset } from "@/lib/email/account";

export const dynamic = "force-dynamic";

/** POST { email }: emails a reset link (opens the website). Always answers the same, so it can't reveal accounts. */
export const POST = route(async (req) => {
  const { email } = await readJson(req, z.object({ email: z.string().trim().toLowerCase().email().max(200) }));
  const [user] = await db.select({ id: schema.users.id, email: schema.users.email, name: schema.users.name }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (user && !(await recentlySent(user.id, "reset_password"))) await sendPasswordReset(user).catch((e) => console.error("[api reset]", e instanceof Error ? e.message : e));
  return { ok: true };
});
