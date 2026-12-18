import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { ApiError, apiSession, readJson, route } from "@/lib/api/http";
import { validPushToken } from "@/lib/push";

export const dynamic = "force-dynamic";

const body = z.object({ token: z.string().max(240), platform: z.enum(["android", "ios"]).optional() });

/** POST { token: ExponentPushToken[...], platform }: receive push notifications on this phone. Moves the token to this user. */
export const POST = route(async (req) => {
  const s = await apiSession({ pending: true });
  const b = await readJson(req, body);
  if (!validPushToken(b.token)) throw new ApiError(422, "invalid", "That isn’t an Expo push token.");
  await db.insert(schema.pushDevices).values({ userId: s.user.id, token: b.token, platform: b.platform ?? "" })
    .onConflictDoUpdate({ target: schema.pushDevices.token, set: { userId: s.user.id, platform: b.platform ?? "" } });
  return { ok: true };
});

/** DELETE { token }: stop push notifications on this phone (call before signing out). */
export const DELETE = route(async (req) => {
  const s = await apiSession({ pending: true });
  const b = await readJson(req, body);
  await db.delete(schema.pushDevices).where(and(eq(schema.pushDevices.token, b.token), eq(schema.pushDevices.userId, s.user.id)));
  return { ok: true };
});
