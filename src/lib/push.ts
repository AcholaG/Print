import "server-only";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";

// Push notifications to the Printopia app through Expo's push service (https://docs.expo.dev/push-notifications/sending-notifications/).
// Same notifications as the emails (lib/notify.ts), about the person's own work only, never marketing.
// EXPO_ACCESS_TOKEN is optional (only if "enhanced push security" is on in the Expo project). PUSH_API_URL is for tests.

const ENDPOINT = () => process.env.PUSH_API_URL?.trim() || "https://exp.host/--/api/v2/push/send";
const isExpoToken = (t: string) => /^(Exponent|Expo)PushToken\[[A-Za-z0-9_-]{10,200}\]$/.test(t);
export const validPushToken = isExpoToken;

type Push = { title: string; body: string; path: string };

/** Send to every app device of these users. Tokens Expo says are gone are removed. */
export async function pushToUsers(userIds: string[], build: (userId: string) => Push) {
  if (!userIds.length) return;
  const devices = await db.select({ userId: schema.pushDevices.userId, token: schema.pushDevices.token }).from(schema.pushDevices).where(inArray(schema.pushDevices.userId, userIds));
  if (!devices.length) return;
  const messages = devices.map((d) => { const p = build(d.userId); return { to: d.token, title: p.title, body: p.body, data: { path: p.path }, sound: "default" as const }; });
  const headers: Record<string, string> = { "content-type": "application/json", accept: "application/json" };
  const access = process.env.EXPO_ACCESS_TOKEN?.trim();
  if (access) headers.authorization = `Bearer ${access}`;
  const gone: string[] = [];
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const res = await fetch(ENDPOINT(), { method: "POST", headers, body: JSON.stringify(batch) });
    if (!res.ok) { console.error("[push]", res.status); continue; }
    const out = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
    out?.data?.forEach((t, j) => { if (t.status === "error" && t.details?.error === "DeviceNotRegistered") gone.push(batch[j].to); });
  }
  if (gone.length) await db.delete(schema.pushDevices).where(inArray(schema.pushDevices.token, gone));
}
