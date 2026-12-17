import "server-only";
import { emailOk, type Session } from "@/lib/auth";

/** Writing to the network needs a confirmed email (when required) and an organization that isn't suspended. */
export function gateWrite(s: Session) {
  if (s.org.suspendedAt) return "This account is suspended. Contact support if you think this is a mistake.";
  if (!emailOk(s)) return "Confirm your email address first: open Account in your workspace to resend the link.";
  return null;
}
