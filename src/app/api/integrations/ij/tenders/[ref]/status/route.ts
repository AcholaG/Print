import { NextResponse } from "next/server";
import { z } from "zod";
import { bad, readSigned, tenderByRef, tenderView } from "@/lib/integrations/ij";
import { completeAwarded, setOpportunityState } from "@/lib/workflow";

export const dynamic = "force-dynamic";

/** Close, reopen or cancel a tender, or mark the awarded work completed (which lets the manufacturer review it on Printopia). */
export async function POST(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const r = await readSigned(req);
  if (r instanceof NextResponse) return r;
  const p = z.object({ status: z.enum(["open", "closed", "cancelled", "completed"]) }).safeParse(r.json);
  if (!p.success) return bad("status must be open, closed, cancelled or completed");
  const ref = decodeURIComponent((await params).ref);
  const op = await tenderByRef(ref);
  if (!op) return bad("not found", 404);
  const changed = p.data.status === "completed" ? await completeAwarded(op.id, op.orgId) : await setOpportunityState(op.id, op.orgId, p.data.status);
  return NextResponse.json({ changed, tender: await tenderView(ref) }, { status: changed ? 200 : 409 });
}
