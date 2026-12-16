import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, readSigned, tenderByRef, tenderView } from "@/lib/integrations/ij";
import { awardOpportunity } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** Award from the IJ Workspace: the same rule as awarding on Printopia (once, a submitted bid, open or closed tender). */
export async function POST(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const r = await readSigned(req);
  if (r instanceof NextResponse) return r;
  const p = z.object({ bid_id: z.string().uuid() }).safeParse(r.json);
  if (!p.success) return bad("bid_id is required");
  const ref = decodeURIComponent((await params).ref);
  const op = await tenderByRef(ref);
  if (!op) return bad("not found", 404);
  const awarded = await awardOpportunity(op.id, op.orgId, p.data.bid_id);
  const view = await tenderView(ref);
  return NextResponse.json({ awarded, tender: view }, { status: awarded || view?.awarded_bid_id === p.data.bid_id ? 200 : 409 });
}
