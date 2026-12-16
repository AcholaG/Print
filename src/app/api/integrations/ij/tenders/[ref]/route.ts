import { NextResponse } from "next/server";
import { readSigned, tenderView } from "@/lib/integrations/ij";

export const dynamic = "force-dynamic";

/** The tender's status and bids, for the manufacturer's IJ Workspace. IJ must read this back before acting on an event. */
export async function GET(req: Request, { params }: { params: Promise<{ ref: string }> }) {
  const r = await readSigned(req);
  if (r instanceof NextResponse) return r;
  const view = await tenderView(decodeURIComponent((await params).ref));
  return view ? NextResponse.json(view) : NextResponse.json({ error: "not found" }, { status: 404 });
}
