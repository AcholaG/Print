import { route } from "@/lib/api/http";
import { productCard } from "@/lib/api/present";
import { listStore } from "@/lib/catalog/data";

export const dynamic = "force-dynamic";

/** GET ?org=&q=&category= : products in suppliers' and printers' stores (active, from active sellers). */
export const GET = route(async (req) => {
  const u = new URL(req.url).searchParams;
  const q = (u.get("q") ?? "").trim().toLowerCase().slice(0, 80), category = u.get("category");
  const org = u.get("org") ?? undefined;
  const rows = await listStore({ orgId: org && /^[0-9a-f-]{36}$/i.test(org) ? org : undefined, limit: 100 });
  return { products: rows.filter((r) => (!category || r.product.category === category) && (!q || [r.product.title, r.product.description, r.seller.name].some((x) => x.toLowerCase().includes(q)))).map(productCard) };
});
