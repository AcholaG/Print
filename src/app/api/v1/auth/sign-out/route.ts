import { route } from "@/lib/api/http";
import { deleteAppSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** POST: ends this app session (the bearer token stops working). */
export const POST = route(async () => { await deleteAppSession(); return { ok: true }; });
