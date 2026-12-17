import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { REFERENCE_PREFIX, paystackEnabled, verifyPlanPayment } from "@/lib/billing/paystack";
import { ORDER_REFERENCE_PREFIX, verifyOrderPayment } from "@/lib/orders/payments";

/**
 * Paystack webhook (Settings → API Keys & Webhooks → Webhook URL: <APP_URL>/api/webhooks/paystack), signed with the
 * secret key (x-paystack-signature = HMAC-SHA512 of the raw body). The body is only a hint: the payment is recorded
 * by verifyPlanPayment (plans) or verifyOrderPayment (orders), which ask Paystack's verify API and checks reference, amount and currency.
 */
export const dynamic = "force-dynamic";

function signatureOk(body: string, got: string | null) {
  const key = process.env.PAYSTACK_SECRET_KEY?.trim();
  if (!key || !got) return false;
  const want = Buffer.from(createHmac("sha512", key).update(body, "utf8").digest("hex"), "utf8");
  const have = Buffer.from(got, "utf8");
  return want.length === have.length && timingSafeEqual(want, have);
}

export async function POST(req: Request) {
  if (!paystackEnabled()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  const body = await req.text();
  if (!signatureOk(body, req.headers.get("x-paystack-signature"))) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  let evt: { event?: string; data?: { reference?: string } };
  try { evt = JSON.parse(body); } catch { return NextResponse.json({ error: "invalid json" }, { status: 400 }); }
  const reference = evt.data?.reference ?? "";
  const isOrder = reference.startsWith(ORDER_REFERENCE_PREFIX);
  if (evt.event !== "charge.success" || !(reference.startsWith(REFERENCE_PREFIX) || isOrder)) return NextResponse.json({ ok: true, ignored: true });
  try {
    const r = isOrder ? await verifyOrderPayment(reference) : await verifyPlanPayment(reference);
    return NextResponse.json({ ok: true, status: r.status, recorded: r.recorded });
  } catch (e) {
    console.error("paystack webhook: verify failed", reference, e);
    return NextResponse.json({ error: "verify failed" }, { status: 502 });
  }
}
