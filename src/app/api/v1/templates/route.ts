import { route } from "@/lib/api/http";
import { TEMPLATES } from "@/lib/catalog/templates";

export const dynamic = "force-dynamic";

/** GET: every service template (what a client chooses and how it's measured). Printers' prices come with each service. */
export const GET = route(async () => ({ templates: TEMPLATES }));
