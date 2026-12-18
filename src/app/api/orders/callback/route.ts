import { NextResponse } from "next/server";
import { appUrl } from "@/lib/email";
import { ORDER_REFERENCE_PREFIX, verifyOrderPayment } from "@/lib/orders/payments";

export const dynamic = "force-dynamic";

/** Paystack sends the buyer back here. The query string is only a hint: verifyOrderPayment asks Paystack. */
export async function GET(req: Request) {
  const reference = new URL(req.url).searchParams.get("reference") ?? "";
  if (!reference.startsWith(ORDER_REFERENCE_PREFIX)) return NextResponse.redirect(appUrl("/workspace/orders"), 303);
  try {
    const r = await verifyOrderPayment(reference);
    return NextResponse.redirect(appUrl(r.orderId ? `/workspace/orders/${r.orderId}?payment=${encodeURIComponent(r.status)}` : "/workspace/orders"), 303);
  } catch (e) {
    console.error("paystack order callback: verify failed", reference, e);
    return NextResponse.redirect(appUrl("/workspace/orders?payment=pending"), 303);
  }
}
