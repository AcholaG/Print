import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { apiSession, readJson, route } from "@/lib/api/http";
import { me } from "@/lib/api/present";

export const dynamic = "force-dynamic";

/** GET: the signed-in user, organization, what they can do, and anything pending (new password, terms). */
export const GET = route(async () => me(await apiSession({ pending: true })));

/** PATCH { name?, emailNotifications? } */
export const PATCH = route(async (req) => {
  const s = await apiSession();
  const b = await readJson(req, z.object({ name: z.string().trim().min(2).max(120).optional(), emailNotifications: z.boolean().optional() }));
  if (b.name !== undefined || b.emailNotifications !== undefined) await db.update(schema.users).set(b).where(eq(schema.users.id, s.user.id));
  return { ok: true };
});
