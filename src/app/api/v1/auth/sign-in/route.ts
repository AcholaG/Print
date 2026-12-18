import { z } from "zod";
import { ApiError, readJson, route } from "@/lib/api/http";
import { checkCredentials } from "@/lib/auth/credentials";
import { createAppSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** POST { email, password, device? } → { token, expiresAt }. Send the token as "Authorization: Bearer <token>". */
export const POST = route(async (req) => {
  const b = await readJson(req, z.object({ email: z.string().max(200), password: z.string().max(200), device: z.string().max(120).optional() }));
  const r = await checkCredentials(b.email, b.password);
  if (!r.ok) throw new ApiError(r.reason === "throttled" ? 429 : 401, r.reason === "throttled" ? "throttled" : "invalid_credentials", r.message);
  const { token, expiresAt } = await createAppSession(r.user.id, b.device ?? "");
  return { token, expiresAt, mustChangePassword: r.user.mustChangePassword };
});
