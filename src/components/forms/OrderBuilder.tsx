"use client";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { placeProductOrder, placeServiceOrder } from "@/app/actions/orders";
import { CUSTOM, offered, optKey, priceOf, PriceError, type Pricing, type Selection } from "@/lib/catalog/pricing";
import type { Template } from "@/lib/catalog/templates";
import { money } from "@/lib/format";
import { Field, FormError, Submit } from "./Form";

const cm = (v: string) => { const n = Math.round(Number(v) * 100); return Number.isFinite(n) && n > 0 ? n : null; }; // metres -> cm
const whole = (v: string) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; };

function DeliveryFields({ errors }: { errors: Record<string, string> }) {
  const [delivery, setDelivery] = useState("collect");
  return (
    <>
      <fieldset className="choice-row">
        <legend>Delivery</legend>
        <label><input type="radio" name="delivery" value="collect" checked={delivery === "collect"} onChange={() => setDelivery("collect")} /> I’ll collect</label>
        <label><input type="radio" name="delivery" value="deliver" checked={delivery === "deliver"} onChange={() => setDelivery("deliver")} /> Deliver to me</label>
      </fieldset>
      {delivery === "deliver" ? <Field label="Delivery address" error={errors.address} hint="Delivery cost is agreed with the seller unless included in the price."><textarea name="address" rows={2} maxLength={500} required /></Field> : null}
      <Field label="Notes for the seller (optional)"><textarea name="notes" rows={3} maxLength={2000} placeholder="Deadline, colours, finishing, anything else" /></Field>
    </>
  );
}

function Due({ total, currency, depositBps }: { total: number; currency: string; depositBps: number }) {
  const first = depositBps >= 10000 ? total : Math.ceil((total * depositBps) / 10000);
  return first < total
    ? <p className="order-due">Pay now: <b>{money(currency, first)}</b> deposit ({depositBps / 100}%) · balance {money(currency, total - first)} before collection or dispatch</p>
    : <p className="order-due">Paid in full when you order.</p>;
}

/** Configure a printing service, see the price, and order. The server recomputes the price from the same rules. */
export function ServiceOrderForm({ serviceId, template: t, pricing: p, currency, designFeeMinor, sampleFeeMinor, depositBps, canOrder, signInHref }: {
  serviceId: string; template: Template; pricing: Pricing; currency: string; designFeeMinor: number | null; sampleFeeMinor: number | null; depositBps: number; canOrder: boolean; signInHref: string;
}) {
  const [state, action] = useActionState(placeServiceOrder, undefined);
  const e = state?.errors ?? {};
  const split = t.groups.find((g) => g.kind === "split");
  const [choices, setChoices] = useState<Record<string, string>>(() => Object.fromEntries(t.groups.filter((g) => g.kind === "choice").map((g) => [g.id, offered(t, p, g.id)[0]?.id ?? (g.customSize && p.customSqm != null ? CUSTOM : "")])));
  const [custom, setCustom] = useState({ w: "", h: "" });
  const [splitQty, setSplitQty] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(String(p.minQty));
  const [length, setLength] = useState("");
  const [area, setArea] = useState({ w: "", h: "" });
  const [design, setDesign] = useState<"upload" | "request">("upload");
  const [sample, setSample] = useState(false);

  const selection: Selection = useMemo(() => ({
    choices,
    customCm: Object.values(choices).includes(CUSTOM) ? { width: whole(custom.w), height: whole(custom.h) } : null,
    split: split ? Object.fromEntries(Object.entries(splitQty).map(([k, v]) => [k, whole(v)])) : undefined,
    quantity: split ? 0 : whole(qty),
    lengthCm: t.unit === "metre" ? cm(length) : null,
    sqmCm: t.unit === "sqm" ? { width: whole(area.w), height: whole(area.h) } : null,
  }), [choices, custom, split, splitQty, qty, t.unit, length, area]);

  let quote = null, problem = "";
  try { quote = priceOf(t, p, selection); } catch (err) { problem = err instanceof PriceError ? err.message : "Check your choices."; }
  const designFee = design === "request" ? designFeeMinor ?? 0 : 0;
  const sampleFee = sample ? sampleFeeMinor ?? 0 : 0;
  const total = quote ? quote.totalMinor + designFee + sampleFee : 0;

  return (
    <form action={action} className="form order-form">
      <FormError error={state?.error} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="selection" value={JSON.stringify(selection)} />
      {t.groups.map((g) => g.kind === "choice" ? (
        <Field key={g.id} label={g.label}>
          <select value={choices[g.id]} onChange={(ev) => setChoices({ ...choices, [g.id]: ev.target.value })}>
            {offered(t, p, g.id).map((o) => <option key={o.id} value={o.id}>{o.label}{p.options[optKey(g.id, o.id)] ? ` (+${money(currency, p.options[optKey(g.id, o.id)]!)})` : ""}</option>)}
            {g.customSize && p.customSqm != null ? <option value={CUSTOM}>Custom size ({money(currency, p.customSqm)} per m²)</option> : null}
          </select>
        </Field>
      ) : (
        <fieldset key={g.id} className="split-qty">
          <legend>{g.label}: how many of each</legend>
          {offered(t, p, g.id).map((o) => (
            <label key={o.id}><span>{o.label}{p.options[optKey(g.id, o.id)] ? <small className="muted"> +{money(currency, p.options[optKey(g.id, o.id)]!)}</small> : null}</span>
              <input type="number" min={0} inputMode="numeric" value={splitQty[o.id] ?? ""} placeholder="0" onChange={(ev) => setSplitQty({ ...splitQty, [o.id]: ev.target.value })} /></label>
          ))}
        </fieldset>
      ))}
      {Object.values(choices).includes(CUSTOM) ? (
        <div className="form-row">
          <Field label="Custom width (cm)"><input type="number" min={1} value={custom.w} onChange={(ev) => setCustom({ ...custom, w: ev.target.value })} /></Field>
          <Field label="Custom height (cm)"><input type="number" min={1} value={custom.h} onChange={(ev) => setCustom({ ...custom, h: ev.target.value })} /></Field>
        </div>
      ) : null}
      {t.unit === "metre" ? <Field label="Length of each piece (metres)"><input inputMode="decimal" value={length} placeholder="e.g. 2.5" onChange={(ev) => setLength(ev.target.value)} /></Field> : null}
      {t.unit === "sqm" ? (
        <div className="form-row">
          <Field label="Width of each piece (cm)"><input type="number" min={1} value={area.w} onChange={(ev) => setArea({ ...area, w: ev.target.value })} /></Field>
          <Field label="Height of each piece (cm)"><input type="number" min={1} value={area.h} onChange={(ev) => setArea({ ...area, h: ev.target.value })} /></Field>
        </div>
      ) : null}
      {!split ? <Field label={t.unit === "piece" ? "Quantity" : "Number of pieces"} hint={p.minQty > 1 ? `Minimum ${p.minQty}` : undefined}><input type="number" min={1} value={qty} onChange={(ev) => setQty(ev.target.value)} /></Field> : null}

      <fieldset className="choice-row">
        <legend>Design</legend>
        <label><input type="radio" name="design" value="upload" checked={design === "upload"} onChange={() => setDesign("upload")} /> I’ll upload my design</label>
        {designFeeMinor != null ? <label><input type="radio" name="design" value="request" checked={design === "request"} onChange={() => setDesign("request")} /> Design it for me (+{money(currency, designFeeMinor)})</label> : null}
      </fieldset>
      {design === "upload" ? <Field label="Design files" hint="PDF, AI, JPEG, PNG, TIFF, PSD, EPS, CorelDRAW or ZIP, up to 40 MB each (5 files). You can add more later."><input type="file" name="designFiles" multiple /></Field>
        : <p className="muted small">The printer will send you a proof to approve before printing.</p>}
      {sampleFeeMinor != null ? <label className="check"><input type="checkbox" name="sample" value="1" checked={sample} onChange={(ev) => setSample(ev.target.checked)} /> Send me a sample to approve before production ({sampleFeeMinor ? `+${money(currency, sampleFeeMinor)}` : "free"})</label> : null}
      <DeliveryFields errors={e} />

      <div className="order-summary" aria-live="polite">
        {quote ? (
          <>
            {quote.lines.map((l) => <p key={l.label}><span>{l.label === "Each" ? `${l.pieces.toLocaleString("en")} × ${money(currency, l.unitMinor)}` : `${l.label}: ${l.pieces} × ${money(currency, l.unitMinor)}`}</span><b>{money(currency, l.totalMinor)}</b></p>)}
            {quote.discountMinor ? <p><span>Quantity discount ({quote.discountBps / 100}%)</span><b>−{money(currency, quote.discountMinor)}</b></p> : null}
            {designFee ? <p><span>Design</span><b>{money(currency, designFee)}</b></p> : null}
            {sample ? <p><span>Sample</span><b>{sampleFee ? money(currency, sampleFee) : "Free"}</b></p> : null}
            <p className="order-total"><span>Total</span><b>{money(currency, total)}</b></p>
            <Due total={total} currency={currency} depositBps={depositBps} />
          </>
        ) : <p className="muted">{problem}</p>}
      </div>
      {canOrder ? <Submit>Place order</Submit> : <Link className="primary" href={signInHref}>Sign in to order</Link>}
    </form>
  );
}

/** Order a supplier's product: quantity, delivery, notes. */
export function ProductOrderForm({ productId, priceMinor, currency, unitLabel, minQty, stock, depositBps, canOrder, signInHref }: {
  productId: string; priceMinor: number; currency: string; unitLabel: string; minQty: number; stock: number | null; depositBps: number; canOrder: boolean; signInHref: string;
}) {
  const [state, action] = useActionState(placeProductOrder, undefined);
  const [qty, setQty] = useState(String(minQty));
  const n = whole(qty);
  const total = n * priceMinor;
  return (
    <form action={action} className="form order-form">
      <FormError error={state?.error} />
      <input type="hidden" name="productId" value={productId} />
      <Field label={`Quantity (${unitLabel}s)`} hint={`${minQty > 1 ? `Minimum ${minQty}. ` : ""}${stock != null ? `${stock} in stock.` : ""}`}><input type="number" name="quantity" min={minQty} max={stock ?? undefined} value={qty} onChange={(ev) => setQty(ev.target.value)} /></Field>
      <DeliveryFields errors={state?.errors ?? {}} />
      <div className="order-summary">
        <p><span>{n.toLocaleString("en")} × {money(currency, priceMinor)}</span><b>{money(currency, total)}</b></p>
        <p className="order-total"><span>Total</span><b>{money(currency, total)}</b></p>
        {n ? <Due total={total} currency={currency} depositBps={depositBps} /> : null}
      </div>
      {canOrder ? <Submit>Place order</Submit> : <Link className="primary" href={signInHref}>Sign in to order</Link>}
    </form>
  );
}
