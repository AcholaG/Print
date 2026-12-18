import { z } from "zod";
import { ApiError, readJson, route } from "@/lib/api/http";
import { createAccount, signUpSchema } from "@/lib/auth/credentials";
import { createAppSession } from "@/lib/auth/session";
import { sendVerification } from "@/lib/email/account";
import { TERMS_VERSION } from "@/lib/legal";

export const dynamic = "force-dynamic";

/**
 * POST { kind, name, orgName?, location, email, password, acceptTerms, device? } → { token, expiresAt }.
 * acceptTerms must be the current terms version the app showed (GET /api/v1/meta gives it).
 */
export const POST = route(async (req) => {
  const raw = await readJson(req, z.object({ acceptTerms: z.string().max(40).optional(), device: z.string().max(120).optional() }).passthrough());
  if (raw.acceptTerms !== TERMS_VERSION) throw new ApiError(422, "invalid", "Accept the Terms of use and Privacy policy.", { acceptTerms: "Accept the current Terms of use and Privacy policy." });
  const input = signUpSchema.parse(raw);
  const userId = await createAccount(input, "app_sign_up");
  if (!userId) throw new ApiError(409, "email_taken", "There is already an account with this email. Sign in instead.", { email: "There is already an account with this email." });
  const { token, expiresAt } = await createAppSession(userId, raw.device ?? "");
  await sendVerification({ id: userId, email: input.email, name: input.name }).catch((e) => console.error("[api sign-up] verification email", e instanceof Error ? e.message : e));
  return { token, expiresAt };
});
