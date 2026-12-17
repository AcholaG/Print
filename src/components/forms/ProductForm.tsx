"use client";

import { useActionState, useState } from "react";
import { createProduct } from "@/app/actions/network";
import { currencies, productCategories } from "@/lib/accounts";
import type { ProductOffer } from "@/lib/catalogue";
import { Field, FormError, Submit } from "./Form";

type TierInput = { id: number; channel: string; size: string; grade: string; quantity: string; price: string };
type Listing = { id: string; title: string; category: string; description: string; offer: ProductOffer | null; photoKey: string | null };

export function ProductForm({ supplier, listing }: { supplier: boolean; listing?: Listing }) {
  const [state, action] = useActionState(createProduct, undefined);
  const [delivery, setDelivery] = useState(!!listing?.offer?.delivery);
  const [tiers, setTiers] = useState<TierInput[]>(() => listing?.offer?.tiers.map((tier, id) => ({
    id, channel: tier.channel, size: tier.size, grade: tier.grade, quantity: String(tier.minQuantity), price: String(tier.unitPriceMinor / 100),
  })) ?? []);
  const [nextId, setNextId] = useState(tiers.length);
  function updateTier(id: number, field: keyof Omit<TierInput, "id">, value: string) {
    setTiers((rows) => rows.map((row) => row.id === id ? { ...row, [field]: value } : row));
  }
  const offer = listing?.offer;
  const v = state?.values;
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      {listing ? <input type="hidden" name="productId" value={listing.id} /> : null}
      <Field label="Product or service name" error={e.title}><input name="title" required maxLength={120} defaultValue={v?.title ?? listing?.title} /></Field>
      <Field label="Category" error={e.category}><select name="category" defaultValue={v?.category ?? listing?.category}>{productCategories.map((category) => <option key={category}>{category}</option>)}</select></Field>
      <Field label="Description" error={e.description}><textarea name="description" rows={4} maxLength={1500} required defaultValue={v?.description ?? listing?.description} /></Field>
      {supplier ? (
        <>
          <Field label="Product photo" error={e.photo} hint="Optional. JPEG, PNG or WebP, up to 4 MB."><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
          {listing?.photoKey ? <label><input type="checkbox" name="removePhoto" value="yes" /> Remove the existing photo</label> : null}
          <div className="form-row">
            <Field label="Currency" error={e.currency}><select name="currency" defaultValue={v?.currency ?? offer?.currency ?? "KES"}>{currencies.map((currency) => <option key={currency}>{currency}</option>)}</select></Field>
            <Field label="Selling unit" error={e.unit}><input name="unit" required maxLength={50} placeholder="e.g. ream, roll, kilogram" defaultValue={v?.unit ?? offer?.unit ?? "item"} /></Field>
          </div>
          <fieldset className="form">
            <legend>Retail and wholesale pricing</legend>
            <p className="muted small">Add a price per selling unit for each size, grade or minimum quantity. Leave pricing empty to invite price enquiries.</p>
            {tiers.map((tier, index) => {
              const id = tier.id;
              return (
                <fieldset key={id} className="form ws-panel">
                  <legend>Price tier {index + 1}</legend>
                  {e[`tier-${index}`] ? <p className="field-error">{e[`tier-${index}`]}</p> : null}
                  <div className="form-row">
                    <Field label="Sales channel"><select name="tierChannel" value={tier.channel} onChange={(event) => updateTier(id, "channel", event.target.value)}><option value="retail">Retail</option><option value="wholesale">Wholesale</option></select></Field>
                    <Field label="Minimum quantity"><input name="tierQuantity" type="number" min={1} step={1} max={1_000_000_000} required value={tier.quantity} onChange={(event) => updateTier(id, "quantity", event.target.value)} /></Field>
                  </div>
                  <div className="form-row">
                    <Field label="Size (optional)"><input name="tierSize" maxLength={80} placeholder="e.g. A4" value={tier.size} onChange={(event) => updateTier(id, "size", event.target.value)} /></Field>
                    <Field label="Grade or quality (optional)"><input name="tierGrade" maxLength={80} placeholder="e.g. 150 gsm coated" value={tier.grade} onChange={(event) => updateTier(id, "grade", event.target.value)} /></Field>
                  </div>
                  <Field label="Price per selling unit"><input name="tierPrice" inputMode="decimal" required value={tier.price} onChange={(event) => updateTier(id, "price", event.target.value)} /></Field>
                  <button className="secondary fit" type="button" onClick={() => setTiers((rows) => rows.filter((row) => row.id !== id))}>Remove price tier {index + 1}</button>
                </fieldset>
              );
            })}
            <button type="button" className="secondary fit" disabled={tiers.length >= 24} onClick={() => { setTiers((rows) => [...rows, { id: nextId, channel: "retail", size: "", grade: "", quantity: "1", price: "" }]); setNextId(nextId + 1); }}>Add price tier</button>
          </fieldset>
          <fieldset className="form">
            <legend>Delivery</legend>
            <label><input name="delivery" type="checkbox" value="yes" checked={delivery} onChange={(event) => setDelivery(event.target.checked)} /> Offer delivery</label>
            {delivery ? (
              <>
                <Field label="Delivery area" error={e.deliveryArea}><input name="deliveryArea" required maxLength={200} placeholder="e.g. Nairobi County and nearby towns" defaultValue={v?.deliveryArea ?? offer?.delivery?.area} /></Field>
                <div className="form-row">
                  <Field label="Delivery fee (optional)" error={e.deliveryFee} hint="Use 0 for free delivery or leave blank to quote."><input name="deliveryFee" inputMode="decimal" defaultValue={v?.deliveryFee ?? (offer?.delivery?.feeMinor == null ? "" : offer.delivery.feeMinor / 100)} /></Field>
                  <Field label="Timing and terms (optional)" error={e.deliveryTerms}><input name="deliveryTerms" maxLength={400} placeholder="e.g. 2 working days, minimum 5 reams" defaultValue={v?.deliveryTerms ?? offer?.delivery?.terms} /></Field>
                </div>
              </>
            ) : null}
          </fieldset>
        </>
      ) : null}
      <Submit>{listing ? "Save changes" : "Save listing"}</Submit>
    </form>
  );
}
