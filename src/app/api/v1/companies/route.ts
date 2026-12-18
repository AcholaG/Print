import { z } from "zod";
import { regions } from "@/lib/accounts";
import { route } from "@/lib/api/http";
import { orgCard } from "@/lib/api/present";
import { listOrgs } from "@/lib/data/orgs";

export const dynamic = "force-dynamic";

/** GET ?kind=printer|supplier|corporate&category=&region=&q= : the company directory with reputation from our own records. */
export const GET = route(async (req) => {
  const u = new URL(req.url).searchParams;
  const kind = z.enum(["printer", "supplier", "corporate"]).optional().catch(undefined).parse(u.get("kind") ?? undefined);
  const region = regions.includes(u.get("region") ?? "") ? u.get("region")! : undefined;
  const rows = await listOrgs({ kind, kinds: kind ? undefined : ["printer", "supplier", "corporate"], category: u.get("category") || undefined, region, q: (u.get("q") ?? "").trim().slice(0, 80) || undefined, limit: 100 });
  return { companies: rows.map((r) => ({ ...orgCard(r.org), categories: r.org.categories, description: r.org.description, jobsCompleted: r.jobs, rating: r.rating, ratings: r.ratings })) };
});
