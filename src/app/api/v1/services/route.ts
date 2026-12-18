import { route } from "@/lib/api/http";
import { serviceCard } from "@/lib/api/present";
import { listServices } from "@/lib/catalog/data";

export const dynamic = "force-dynamic";

/** GET ?template=&category=&org=&q= : priced services from active printers. */
export const GET = route(async (req) => {
  const u = new URL(req.url).searchParams;
  const q = (u.get("q") ?? "").trim().toLowerCase().slice(0, 80);
  const org = u.get("org") ?? undefined;
  const rows = await listServices({ template: u.get("template") || undefined, category: u.get("category") || undefined, orgId: org && /^[0-9a-f-]{36}$/i.test(org) ? org : undefined, limit: 100 });
  const hit = (r: (typeof rows)[number]) => !q || [r.service.title, r.service.description, r.template.name, r.seller.name].some((x) => x.toLowerCase().includes(q));
  return { services: rows.filter(hit).map(serviceCard) };
});
