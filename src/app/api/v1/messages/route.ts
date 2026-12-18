import { z } from "zod";
import { apiSession, apiWriter, readJson, route } from "@/lib/api/http";
import { messagesFor } from "@/lib/data/misc";
import { sendOrgMessage } from "@/lib/opportunities-write";

export const dynamic = "force-dynamic";

/** GET: the latest 100 messages to or from this organization, newest first (the app groups them by the other side). */
export const GET = route(async () => {
  const s = await apiSession();
  const rows = await messagesFor(s.org.id);
  return { messages: rows.map((r) => ({ id: r.m.id, body: r.m.body, createdAt: r.m.createdAt, mine: r.m.fromOrgId === s.org.id, from: r.from, to: r.to })) };
});

/** POST { to: orgId, body } */
export const POST = route(async (req) => {
  const s = await apiWriter();
  const b = await readJson(req, z.object({ to: z.string().uuid(), body: z.string().max(5000) }));
  return { message: await sendOrgMessage(s, b.to, b.body) };
});
