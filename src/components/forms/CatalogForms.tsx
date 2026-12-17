"use client";
import { useActionState } from "react";
import { saveProduct, saveService } from "@/app/actions/catalog";
import { currencies, productCategories } from "@/lib/accounts";
import { optKey, type Pricing } from "@/lib/catalog/pricing";
import { UNIT_LABEL, type Template } from "@/lib/catalog/templates";
import { Field, FormError, Submit } from "./Form";

const amount = (minor: number | null | undefined) => (minor == null ? "" : String(minor / 100));

type ExistingService = { id: string; title: string; description: string; currency: string; leadTimeDays: number; designFeeMinor: number | null; sampleFeeMinor: number | null; active: boolean; pricing: Pricing };

/** A printer's prices for one template. Leave an option empty to not offer it. */
export function ServiceForm({ template: t, existing }: { template: Template; existing?: ExistingService }) {
  const [state, action] = useActionState(saveService, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  const val = (name: string, fallback: string) => v?.[name] ?? fallback;
  const p = existing?.pricing;
  const unit = UNIT_LABEL[t.unit];
  return (
    <form action={action} className="form ws-panel service-form">
      <FormError error={state?.error} />
      <input type="hidden" name="template" value={t.id} />
      {existing ? <input type="hidden" name="id" value={existing.id} /> : null}
      <div className="form-row">
        <Field label="Name shown to clients" error={e.title}><input name="title" maxLength={120} defaultValue={val("title", existing?.title ?? t.name)} /></Field>
        <Field label="Currency" error={e.currency}><select name="currency" defaultValue={val("currency", existing?.currency ?? "KES")}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <Field label="Description (optional)" error={e.description}><textarea name="description" rows={3} maxLength={1500} defaultValue={val("description", existing?.description ?? "")} placeholder="Turnaround, finishing included, delivery areas…" /></Field>

      <h3>Prices <span className="muted small">({unit}; leave an option empty if you don’t offer it)</span></h3>
      <Field label={`Base price ${unit} (optional)`} error={e.base} hint="Added to every order line before the option prices. Leave empty if your option prices are complete.">
        <input name="base" inputMode="decimal" defaultValue={val("base", amount(p?.base || null))} />
      </Field>
      {t.groups.map((g) => (
        <fieldset key={g.id} className="price-group">
          <legend>{g.label}{g.kind === "split" ? " (client enters a quantity for each)" : ""}</legend>
          {g.options.map((o) => {
            const k = optKey(g.id, o.id);
            return <label key={k} className={e[`opt:${k}`] ? "has-error" : ""}><span>{o.label}</span><input name={`opt:${k}`} inputMode="decimal" placeholder="Not offered" defaultValue={val(`opt:${k}`, amount(p?.options[k]))} /></label>;
          })}
          {g.customSize ? <label className={e.customSqm ? "has-error" : ""}><span>Custom size, price per square metre</span><input name="customSqm" inputMode="decimal" placeholder="Not offered" defaultValue={val("customSqm", amount(p?.customSqm))} /></label> : null}
        </fieldset>
      ))}

      <div className="form-row">
        <Field label="Minimum order quantity" error={e.minQty}><input name="minQty" type="number" min={1} defaultValue={val("minQty", String(p?.minQty ?? 1))} /></Field>
        <Field label="Turnaround (working days)" error={e.leadTimeDays}><input name="leadTimeDays" type="number" min={0} max={365} defaultValue={val("leadTimeDays", String(existing?.leadTimeDays ?? 3))} /></Field>
      </div>
      <fieldset className="price-group tiers">
        <legend>Quantity discounts (optional)</legend>
        {e.tiers ? <p className="field-error">{e.tiers}</p> : null}
        {[0, 1, 2, 3].map((i) => (
          <label key={i}><span>From</span><input name={`tierQty${i}`} type="number" min={2} placeholder="e.g. 100" defaultValue={val(`tierQty${i}`, p?.tiers[i] ? String(p.tiers[i].minQty) : "")} /><span>pieces,</span><input name={`tierPct${i}`} inputMode="decimal" placeholder="%" defaultValue={val(`tierPct${i}`, p?.tiers[i] ? String(p.tiers[i].discountBps / 100) : "")} /><span>% off</span></label>
        ))}
      </fieldset>
      <div className="form-row">
        <Field label="Design fee (optional)" error={e.designFee} hint="If you can design the artwork for clients. Empty: you don’t offer design."><input name="designFee" inputMode="decimal" defaultValue={val("designFee", amount(existing?.designFeeMinor))} /></Field>
        <Field label="Sample fee (optional)" error={e.sampleFee} hint="If clients can ask for a sample before production. Enter 0 for free samples; empty: no samples."><input name="sampleFee" inputMode="decimal" defaultValue={val("sampleFee", amount(existing?.sampleFeeMinor))} /></Field>
      </div>
      <Field label="Photo (optional)" error={e.photo} hint="JPEG, PNG or WebP up to 4 MB. Shown on the service card."><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
      <label className="check"><input type="checkbox" name="active" value="1" defaultChecked={existing?.active ?? true} onChange={(ev) => { const h = ev.currentTarget.form?.elements.namedItem("active_off") as HTMLInputElement | null; if (h) h.disabled = ev.currentTarget.checked; }} /> Show this service to clients</label>
      <input type="hidden" name="active" value="0" id="active_off" disabled={existing?.active ?? true} />
      <Submit>Save service</Submit>
    </form>
  );
}

type ExistingProduct = { id: string; title: string; category: string; description: string; unitLabel: string; currency: string; priceMinor: number | null; stock: number | null; minQty: number; active: boolean };

export function ProductForm({ existing }: { existing?: ExistingProduct }) {
  const [state, action] = useActionState(saveProduct, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  const val = (name: string, fallback: string) => v?.[name] ?? fallback;
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      {existing ? <input type="hidden" name="id" value={existing.id} /> : null}
      <Field label="Product or service name" error={e.title}><input name="title" required maxLength={120} defaultValue={val("title", existing?.title ?? "")} /></Field>
      <Field label="Category" error={e.category}><select name="category" defaultValue={val("category", existing?.category ?? productCategories[0])}>{productCategories.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Description" error={e.description}><textarea name="description" rows={4} maxLength={1500} required defaultValue={val("description", existing?.description ?? "")} /></Field>
      <div className="form-row">
        <Field label="Price per unit" error={e.price} hint="Leave empty to list without a price (buyers then message you)."><input name="price" inputMode="decimal" defaultValue={val("price", amount(existing?.priceMinor))} /></Field>
        <Field label="Unit" error={e.unitLabel} hint="ream, roll, kg, box, piece…"><input name="unitLabel" maxLength={30} defaultValue={val("unitLabel", existing?.unitLabel ?? "piece")} /></Field>
      </div>
      <div className="form-row">
        <Field label="Currency" error={e.currency}><select name="currency" defaultValue={val("currency", existing?.currency ?? "KES")}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Minimum order (units)" error={e.minQty}><input name="minQty" type="number" min={1} defaultValue={val("minQty", String(existing?.minQty ?? 1))} /></Field>
      </div>
      <Field label="Stock (optional)" error={e.stock} hint="Leave empty if you don’t track stock. Reduced automatically when an order is paid."><input name="stock" type="number" min={0} defaultValue={val("stock", existing?.stock == null ? "" : String(existing.stock))} /></Field>
      <Field label="Photo (optional)" error={e.photo} hint="JPEG, PNG or WebP up to 4 MB."><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
      <label className="check"><input type="checkbox" name="active" value="1" defaultChecked={existing?.active ?? true} onChange={(ev) => { const h = ev.currentTarget.form?.elements.namedItem("active_off") as HTMLInputElement | null; if (h) h.disabled = ev.currentTarget.checked; }} /> Show in my store</label>
      <input type="hidden" name="active" value="0" id="active_off" disabled={existing?.active ?? true} />
      <Submit>Save listing</Submit>
    </form>
  );
}
