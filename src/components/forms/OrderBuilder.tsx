"use client";
import { deliveryLabel, type DeliveryOption } from "@/lib/orders/delivery";
import { minQuantityOf, tierFor, variantKey, variantsOf, type ProductOffer } from "@/lib/catalogue";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { placeProductOrder, placeServiceOrder } from "@/app/actions/orders";
import { combos, comboKey, fromLabel, offered, optKey, priceOf, PriceError, runsFor, type Pricing, type Selection } from "@/lib/catalog/pricing";
import type { GroupDef, OptionDef, Template } from "@/lib/catalog/templates";
import { money } from "@/lib/format";
import { Field, FormError, Submit } from "./Form";

const num = (v: string) => { const n = Number(v.replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : null; };
const whole = (v: string) => { const n = Number(v); return Number.isInteger(n) && n > 0 ? n : 0; };

/** Collect, or one of the seller's delivery options (flat fee added to the total, or agreed per order). */
export function DeliveryFields({ errors, options, currency, value, onChange }: { errors: Record<string, string>; options: DeliveryOption[]; currency: string; value: string; onChange: (v: string) => void }) {
  const fee = (o: DeliveryOption) => o.feeMinor == null ? "fee agreed with the seller" : o.feeMinor === 0 ? "free" : `+${money(currency, o.feeMinor)}`;
  return (
    <>
      <fieldset className="choice-row delivery-choice">
        <legend>Delivery</legend>
        <label><input type="radio" name="delivery" value="collect" checked={value === "collect"} onChange={() => onChange("collect")} /> I’ll collect</label>
        {options.length ? options.map((o) => (
          <label key={o.id}><input type="radio" name="delivery" value={`opt:${o.id}`} checked={value === `opt:${o.id}`} onChange={() => onChange(`opt:${o.id}`)} />
            <span>{deliveryLabel(o)} <small className="muted">({fee(o)}){o.terms ? ` · ${o.terms}` : ""}</small></span></label>
        )) : <label><input type="radio" name="delivery" value="deliver" checked={value === "deliver"} onChange={() => onChange("deliver")} /> Deliver to me (cost agreed with the seller)</label>}
      </fieldset>
      {value !== "collect" ? <Field label="Delivery address" error={errors.address} hint="Building, street, town, and a contact phone for the rider or driver."><textarea name="address" rows={2} maxLength={500} required /></Field> : null}
      <Field label="Notes for the seller (optional)"><textarea name="notes" rows={3} maxLength={2000} placeholder="Deadline, colours, finishing, anything else" /></Field>
    </>
  );
}
export const deliveryFee = (options: DeliveryOption[], value: string) => options.find((o) => `opt:${o.id}` === value)?.feeMinor ?? 0;
export const DeliveryLine = ({ options, value, currency }: { options: DeliveryOption[]; value: string; currency: string }) => {
  const o = options.find((x) => `opt:${x.id}` === value);
  return o ? <p><span>Delivery</span><b>{o.feeMinor == null ? "Agreed with seller" : o.feeMinor === 0 ? "Free" : money(currency, o.feeMinor)}</b></p> : null;
};

export function Due({ total, currency, depositBps }: { total: number; currency: string; depositBps: number }) {
  const first = depositBps >= 10000 ? total : Math.ceil((total * depositBps) / 10000);
  return first < total
    ? <p className="order-due">Pay now: <b>{money(currency, first)}</b> deposit ({depositBps / 100}%) · balance {money(currency, total - first)} before collection or dispatch</p>
    : <p className="order-due">Paid in full when you order.</p>;
}

/** Configure a printing service, see the price, and order. The server recomputes the price from the same rules. */
export function ServiceOrderForm({ serviceId, template: t, pricing: p, currency, designFeeMinor, sampleFeeMinor, depositBps, canOrder, signInHref, deliveryOptions = [] }: {
  serviceId: string; template: Template; pricing: Pricing; currency: string; designFeeMinor: number | null; sampleFeeMinor: number | null; depositBps: number; canOrder: boolean; signInHref: string; deliveryOptions?: DeliveryOption[];
}) {
  const [ship, setShip] = useState("collect");
  const [state, action] = useActionState(placeServiceOrder, undefined);
  const e = state?.errors ?? {};
  const pickable = t.groups.filter((g) => g.role !== "sizes");
  const sz = t.groups.find((g) => g.role === "sizes");
  const [choices, setChoices] = useState<Record<string, string>>(() => {
    // Start on the first priced combination, so a price shows straight away.
    const first = combos(t).find((c) => p.variants[c.key] != null || p.runs.some((r) => r.prices[c.key] != null));
    return Object.fromEntries(pickable.map((g) => [g.id, (g.role === "variant" ? first?.parts[g.id] : undefined) ?? offered(t, p, g)[0]?.id ?? ""]));
  });
  const [splitQty, setSplitQty] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(String(p.minQty));
  const [dims, setDims] = useState({ w: "", h: "", d: "" });
  const [pages, setPages] = useState(String(t.book?.minPages ?? ""));
  const [colour, setColour] = useState<"bw" | "colour" | "mixed">("bw");
  const [colourPages, setColourPages] = useState("");
  const [design, setDesign] = useState<"upload" | "request">("upload");
  const [sample, setSample] = useState(false);
  const runs = runsFor(p, comboKey(t, choices));

  const selection: Selection = useMemo(() => ({
    choices,
    split: sz ? Object.fromEntries(Object.entries(splitQty).map(([k, v]) => [k, whole(v)])) : undefined,
    quantity: sz ? 0 : whole(qty),
    dims: t.kind === "area" || t.kind === "box" ? (num(dims.w) && num(dims.h) ? { w: num(dims.w)!, h: num(dims.h)!, ...(t.kind === "box" && num(dims.d) ? { d: num(dims.d)! } : {}) } : null) : null,
    pages: t.kind === "book" ? whole(pages) || null : null,
    colour: t.kind === "book" ? colour : null,
    colourPages: t.kind === "book" && colour === "mixed" ? whole(colourPages) : null,
  }), [choices, sz, splitQty, qty, t.kind, dims, pages, colour, colourPages]);

  let quote = null, problem = "";
  try { quote = priceOf(t, p, selection); } catch (err) { problem = err instanceof PriceError ? err.message : "Check your choices."; }
  const designFee = t.artwork !== "none" && design === "request" ? designFeeMinor ?? 0 : 0;
  const sampleFee = sample ? sampleFeeMinor ?? 0 : 0;
  const total = quote ? quote.totalMinor + designFee + sampleFee + deliveryFee(deliveryOptions, ship) : 0;
  const unit = t.area?.unit;
  const extra = (g: GroupDef, o: OptionDef) => { const a = p.addons[optKey(g.id, o.id)]; return g.role === "addon" && a ? ` (+${money(currency, a)})` : g.role === "areaAddon" && a ? ` (+${money(currency, a)} ${fromLabel(t)})` : ""; };

  return (
    <form action={action} className="form order-form">
      <FormError error={state?.error} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="selection" value={JSON.stringify(selection)} />
      {pickable.map((g) => { const list = offered(t, p, g); return list.length ? (
        <Field key={g.id} label={g.label}>
          <select value={choices[g.id]} onChange={(ev) => setChoices({ ...choices, [g.id]: ev.target.value })}>
            {list.map((o) => <option key={o.id} value={o.id}>{o.label}{extra(g, o)}</option>)}
          </select>
        </Field>
      ) : null; })}

      {t.kind === "area" ? (
        <div className="form-row">
          <Field label={`Width (${unit})`} hint={`${t.area!.minW}–${t.area!.maxW} ${unit}`}><input inputMode="decimal" value={dims.w} onChange={(ev) => setDims({ ...dims, w: ev.target.value })} /></Field>
          <Field label={`Height (${unit})`} hint={`${t.area!.minH}–${t.area!.maxH} ${unit}`}><input inputMode="decimal" value={dims.h} onChange={(ev) => setDims({ ...dims, h: ev.target.value })} /></Field>
        </div>
      ) : null}
      {t.kind === "box" ? (
        <div className="form-row three">
          <Field label="Length (cm)"><input inputMode="decimal" value={dims.w} onChange={(ev) => setDims({ ...dims, w: ev.target.value })} /></Field>
          <Field label="Width (cm)"><input inputMode="decimal" value={dims.d} onChange={(ev) => setDims({ ...dims, d: ev.target.value })} /></Field>
          <Field label="Height (cm)"><input inputMode="decimal" value={dims.h} onChange={(ev) => setDims({ ...dims, h: ev.target.value })} /></Field>
        </div>
      ) : null}
      {t.kind === "book" ? (
        <>
          <Field label="Number of pages" hint={`${t.book!.minPages}–${t.book!.maxPages}${t.book!.pageStep > 1 ? `, in steps of ${t.book!.pageStep}` : ""}`}><input type="number" min={t.book!.minPages} max={t.book!.maxPages} step={t.book!.pageStep} value={pages} onChange={(ev) => setPages(ev.target.value)} /></Field>
          <fieldset className="choice-row"><legend>Printing</legend>
            <label><input type="radio" checked={colour === "bw"} onChange={() => setColour("bw")} /> Black & white</label>
            <label><input type="radio" checked={colour === "colour"} onChange={() => setColour("colour")} /> Colour</label>
            <label><input type="radio" checked={colour === "mixed"} onChange={() => setColour("mixed")} /> Mixed</label>
          </fieldset>
          {colour === "mixed" ? <Field label="Pages in colour" hint="The rest are printed in black & white."><input type="number" min={1} value={colourPages} onChange={(ev) => setColourPages(ev.target.value)} /></Field> : null}
        </>
      ) : null}

      {sz ? (
        <fieldset className="split-qty">
          <legend>{sz.label}: how many of each</legend>
          {offered(t, p, sz).map((o) => (
            <label key={o.id}><span>{o.label}{p.addons[optKey(sz.id, o.id)] ? <small className="muted"> +{money(currency, p.addons[optKey(sz.id, o.id)]!)}</small> : null}</span>
              <input type="number" min={0} inputMode="numeric" value={splitQty[o.id] ?? ""} placeholder="0" onChange={(ev) => setSplitQty({ ...splitQty, [o.id]: ev.target.value })} /></label>
          ))}
        </fieldset>
      ) : runs.length ? (
        <Field label="Quantity"><select value={qty} onChange={(ev) => setQty(ev.target.value)}>
          {!runs.some((r) => String(r.qty) === qty) ? <option value={qty}>Choose a quantity</option> : null}
          {runs.map((r) => <option key={r.qty} value={String(r.qty)}>{r.qty.toLocaleString("en")} for {money(currency, r.totalMinor)}</option>)}
        </select></Field>
      ) : (
        <Field label={t.kind === "book" ? "Number of copies" : "Quantity"} hint={[p.minQty > 1 ? `minimum ${p.minQty}` : "", p.maxQty ? `maximum ${p.maxQty}` : "", p.qtyStep > 1 ? `in steps of ${p.qtyStep}` : ""].filter(Boolean).join(", ") || undefined}>
          <input type="number" min={p.minQty} max={p.maxQty ?? undefined} step={p.qtyStep} value={qty} onChange={(ev) => setQty(ev.target.value)} />
        </Field>
      )}

      {t.artwork !== "none" ? (
        <>
          <fieldset className="choice-row">
            <legend>Design</legend>
            <label><input type="radio" name="design" value="upload" checked={design === "upload"} onChange={() => setDesign("upload")} /> I’ll upload my design</label>
            {designFeeMinor != null ? <label><input type="radio" name="design" value="request" checked={design === "request"} onChange={() => setDesign("request")} /> Design it for me (+{money(currency, designFeeMinor)})</label> : null}
          </fieldset>
          {design === "upload" ? <Field label="Design files" hint="PDF, AI, JPEG, PNG, TIFF, PSD, EPS, CorelDRAW or ZIP, up to 40 MB each (5 files). You can add more later."><input type="file" name="designFiles" multiple /></Field>
            : <p className="muted small">The printer will send you a proof to approve before printing.</p>}
        </>
      ) : <input type="hidden" name="design" value="none" />}
      {sampleFeeMinor != null ? <label className="check"><input type="checkbox" name="sample" value="1" checked={sample} onChange={(ev) => setSample(ev.target.checked)} /> Send me a sample to approve before production ({sampleFeeMinor ? `+${money(currency, sampleFeeMinor)}` : "free"})</label> : null}
      <DeliveryFields errors={e} options={deliveryOptions} currency={currency} value={ship} onChange={setShip} />

      <div className="order-summary" aria-live="polite">
        {quote ? (
          <>
            {quote.lines.map((l) => <p key={l.label}><span>{l.label === "Each" ? `${l.pieces.toLocaleString("en")} × ${money(currency, l.unitMinor)}` : l.label.startsWith("Run of") ? l.label : `${l.label}: ${l.pieces} × ${money(currency, l.unitMinor)}`}</span><b>{money(currency, l.totalMinor)}</b></p>)}
            {quote.discountMinor ? <p><span>Quantity discount ({quote.discountBps / 100}%)</span><b>−{money(currency, quote.discountMinor)}</b></p> : null}
            {designFee ? <p><span>Design</span><b>{money(currency, designFee)}</b></p> : null}
            {sample ? <p><span>Sample</span><b>{sampleFee ? money(currency, sampleFee) : "Free"}</b></p> : null}
            <DeliveryLine options={deliveryOptions} value={ship} currency={currency} />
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
export function ProductOrderForm({ productId, priceMinor, currency, unitLabel, minQty, stock, depositBps, canOrder, signInHref, offer, deliveryOptions = [] }: {
  productId: string; priceMinor: number; currency: string; unitLabel: string; minQty: number; stock: number | null; depositBps: number; canOrder: boolean; signInHref: string; offer?: ProductOffer | null; deliveryOptions?: DeliveryOption[];
}) {
  const [ship, setShip] = useState("collect");
  const [state, action] = useActionState(placeProductOrder, undefined);
  const variants = variantsOf(offer ?? null);
  const [variant, setVariant] = useState(variants[0]?.key ?? "");
  const least = offer ? minQuantityOf(offer, variant) : minQty;
  const [qty, setQty] = useState(String(Number.isFinite(least) ? least : 1));
  const n = whole(qty);
  const tier = offer ? tierFor(offer, variant, n) : null;
  const unit = offer ? tier?.unitPriceMinor ?? 0 : priceMinor;
  const goods = n * unit;
  const total = goods ? goods + deliveryFee(deliveryOptions, ship) : 0;
  const ladder = (offer?.tiers ?? []).filter((t) => variantKey(t) === variant).sort((a, b) => a.minQuantity - b.minQuantity);
  return (
    <form action={action} className="form order-form">
      <FormError error={state?.error} />
      <input type="hidden" name="productId" value={productId} />
      {variants.length ? (
        <Field label="Size and grade"><select name="variant" value={variant} onChange={(ev) => setVariant(ev.target.value)}>{variants.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></Field>
      ) : null}
      {ladder.length ? (
        <ul className="tier-ladder">{ladder.map((t) => <li key={t.minQuantity} className={tier === t ? "on" : undefined}><span>{t.channel === "wholesale" ? "Wholesale" : "Retail"}, from {t.minQuantity.toLocaleString("en")}</span><b>{money(currency, t.unitPriceMinor)}</b></li>)}</ul>
      ) : null}
      <Field label={`Quantity (${unitLabel}s)`} hint={`${least > 1 ? `Minimum ${least}. ` : ""}${stock != null ? `${stock} in stock.` : ""}`}><input type="number" name="quantity" min={Number.isFinite(least) ? least : 1} max={stock ?? undefined} value={qty} onChange={(ev) => setQty(ev.target.value)} /></Field>
      <DeliveryFields errors={state?.errors ?? {}} options={deliveryOptions} currency={currency} value={ship} onChange={setShip} />
      <div className="order-summary">
        {offer && !tier && n ? <p className="field-error">Below the minimum for this size and grade.</p> : null}
        <p><span>{n.toLocaleString("en")} × {money(currency, unit)}</span><b>{money(currency, goods)}</b></p>
        <DeliveryLine options={deliveryOptions} value={ship} currency={currency} />
        <p className="order-total"><span>Total</span><b>{money(currency, total)}</b></p>
        {n && total ? <Due total={total} currency={currency} depositBps={depositBps} /> : null}
      </div>
      {canOrder ? <Submit>Place order</Submit> : <Link className="primary" href={signInHref}>Sign in to order</Link>}
    </form>
  );
}
