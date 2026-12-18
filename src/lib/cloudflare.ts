import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** The Cloudflare request context, or null when not running on Workers (local Node server, build, scripts). */
export function cloudflare() {
  try {
    return getCloudflareContext();
  } catch {
    return null;
  }
}
