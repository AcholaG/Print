import { NextResponse } from "next/server";
import { REFERENCE_PREFIX, verifyPlanPayment } from "@/lib/billing/paystack";
import { appUrl } from "@/lib/email";

export const dynamic = "force-dynamic";

/** Paystack sends the payer back here. The query string is only a hint: verifyPlanPayment asks Paystack. */
export async function GET(req: Request) {
  const reference = new URL(req.url).searchParams.get("reference") ?? "";
  if (!reference.startsWith(REFERENCE_PREFIX)) return NextResponse.redirect(appUrl("/workspace/plan"), 303);
  try {
    const r = await verifyPlanPayment(reference);
    return NextResponse.redirect(appUrl(`/workspace/plan?payment=${encodeURIComponent(r.status)}`), 303);
  } catch (e) {
    console.error("paystack callback: verify failed", reference, e);
    return NextResponse.redirect(appUrl("/workspace/plan?payment=pending"), 303);
  }
}
