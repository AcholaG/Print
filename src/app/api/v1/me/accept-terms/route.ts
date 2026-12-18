import { z } from "zod";
import { db } from "@/db";
import { ApiError, apiSession, readJson, route } from "@/lib/api/http";
import { TERMS_VERSION } from "@/lib/legal";
import { acceptTermsSql } from "@/lib/terms";

export const dynamic = "force-dynamic";

/** POST { version }: record acceptance of the current Terms of use and Privacy policy. */
export const POST = route(async (req) => {
  const s = await apiSession({ pending: true });
  const { version } = await readJson(req, z.object({ version: z.string().max(40) }));
  if (version !== TERMS_VERSION) throw new ApiError(409, "terms_changed", "The terms have changed. Read the current version and accept again.");
  await db.execute(acceptTermsSql(s.user.id, "app_prompt"));
  return { ok: true, version };
});
