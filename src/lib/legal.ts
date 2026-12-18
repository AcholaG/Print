// Details the About, Terms and Privacy pages need. Set them as Worker vars (wrangler.jsonc "vars" or the Cloudflare
// dashboard) once known: no code change. Until then the pages show clearly marked placeholders and a draft notice.
// These pages are a starting draft for a lawyer to review, not legal advice.
export const LEGAL_UPDATED = "17 December 2026";
/**
 * The version of the Terms of use and Privacy policy people accept. Change it (to the new date) whenever either page
 * changes in a way that matters: everyone is then asked to accept again before using their workspace.
 */
export const TERMS_VERSION = "2026-12-17";

export function legal() {
  const v = (name: string) => process.env[name]?.trim() || null;
  return {
    /** The company that runs Printopia and is the data controller (e.g. "Printopia Limited"). */
    entity: v("LEGAL_ENTITY_NAME"),
    /** Where to send legal and privacy requests (e.g. "privacy@printopia.co.ke"). */
    email: v("LEGAL_CONTACT_EMAIL"),
    /** Registered or postal address. */
    address: v("LEGAL_POSTAL_ADDRESS"),
    /** Set LEGAL_PAGES_FINAL=1 after legal review to remove the draft notice. */
    final: process.env.LEGAL_PAGES_FINAL === "1",
  };
}
