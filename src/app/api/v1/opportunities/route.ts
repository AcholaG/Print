import { z } from "zod";
import { bidKindsFor, opportunityKinds, regions } from "@/lib/accounts";
import { apiWriter, readJson, route } from "@/lib/api/http";
import { opportunityCard } from "@/lib/api/present";
import { getSession } from "@/lib/auth";
import { listOpen, matchedFor } from "@/lib/data/opportunities";
import { opportunityInput, postOpportunity } from "@/lib/opportunities-write";

export const dynamic = "force-dynamic";

/**
 * GET ?kind=print_job|tender|trade_printing|supply_request&audience=printer|supplier&region=&q= : open public opportunities.
 * GET ?for=me : open ones this business can bid on and hasn't yet, including invite-only tenders it was invited to.
 */
export const GET = route(async (req) => {
  const u = new URL(req.url).searchParams;
  if (u.get("for") === "me") {
    const s = await getSession();
    if (!s || !bidKindsFor(s.org.kind).length) return { opportunities: [] };
    const rows = await matchedFor(s.org.id, s.org.kind, 50);
    return { opportunities: rows.map((r) => ({ ...opportunityCard(r.op, r.owner), invited: r.invited })) };
  }
  const kind = z.enum(opportunityKinds as unknown as [string, ...string[]]).optional().catch(undefined).parse(u.get("kind") ?? undefined) as (typeof opportunityKinds)[number] | undefined;
  const audience = z.enum(["printer", "supplier"]).optional().catch(undefined).parse(u.get("audience") ?? undefined);
  const region = regions.includes(u.get("region") ?? "") ? u.get("region")! : undefined;
  const rows = await listOpen({ kinds: kind ? [kind] : undefined, tenderAudience: audience, region, q: (u.get("q") ?? "").trim().slice(0, 80) || undefined, limit: 100 });
  return { opportunities: rows.map((r) => opportunityCard(r.op, r.owner)) };
});

/** POST { kind, tenderAudience?, title, specifications, quantity, location, currency, budgetMinor?, closesOn, inviteOnly?, invite?: orgIds } */
export const POST = route(async (req) => {
  const s = await apiWriter();
  const raw = await readJson(req, z.object({ budgetMinor: z.number().int().positive().max(1e13).nullable().optional(), inviteOnly: z.boolean().optional(), invite: z.array(z.string()).max(50).optional() }).passthrough());
  const p = opportunityInput.parse(raw);
  const id = await postOpportunity(s, { ...p, budgetMinor: raw.budgetMinor ?? null, inviteOnly: !!raw.inviteOnly, invite: raw.invite ?? [] });
  return { id };
});
