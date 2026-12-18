import { ApiError, apiSession, route } from "@/lib/api/http";
import { recentlySent, sendVerification } from "@/lib/email/account";

export const dynamic = "force-dynamic";

/** POST: email the confirmation link again. */
export const POST = route(async () => {
  const s = await apiSession();
  if (s.user.emailVerifiedAt) throw new ApiError(409, "already_verified", "Your email address is already confirmed.");
  if (await recentlySent(s.user.id, "verify_email")) throw new ApiError(429, "throttled", "We sent a link less than a minute ago. Check your inbox and spam folder.");
  await sendVerification(s.user);
  return { ok: true };
});
