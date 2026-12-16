import { NextResponse } from "next/server";
import { appUrl } from "@/lib/email";
import { bad, readSigned, tenderSchema, upsertTender } from "@/lib/integrations/ij";

export const dynamic = "force-dynamic";

/** IJ posts (or, while open with no bids, updates) a manufacturer's tender. Idempotent on tender_ref. */
export async function POST(req: Request) {
  const r = await readSigned(req);
  if (r instanceof NextResponse) return r;
  const p = tenderSchema.safeParse(r.json);
  if (!p.success) return bad(p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const res = await upsertTender(p.data);
  if ("error" in res) return bad(res.error!, 409);
  return NextResponse.json({ opportunity_id: res.id, created: res.created, updated: res.updated, url: appUrl(`/opportunities/${res.id}`) }, { status: res.created ? 201 : 200 });
}
