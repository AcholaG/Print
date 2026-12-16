// OpenNext adapter settings for Cloudflare. Pages are rendered on each request (they depend on the signed-in
// account), so no shared page cache is configured. Same setup as Industrial Journal.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig({});
