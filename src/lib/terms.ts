import "server-only";
import { sql } from "drizzle-orm";
import { TERMS_VERSION } from "@/lib/legal";

export type AcceptanceMethod = "sign_up" | "invitation" | "prompt" | "app_sign_up" | "app_prompt";

/**
 * One statement that records an acceptance of the current Terms of use and Privacy policy: a history row (once per
 * version) and the version on the user. Run it with db.execute or tx.execute.
 */
export function acceptTermsSql(userId: string, method: AcceptanceMethod) {
  return sql`with a as (
      insert into terms_acceptances (user_id, version, method) values (${userId}, ${TERMS_VERSION}, ${method})
      on conflict (user_id, version) do nothing returning user_id)
    update users set terms_version = ${TERMS_VERSION}, terms_accepted_at = now() where id = ${userId} returning id`;
}

/** The form sends the version the person saw; it must be the current one. */
export const acceptedCurrent = (form: FormData) => form.get("accept_terms") === TERMS_VERSION;
