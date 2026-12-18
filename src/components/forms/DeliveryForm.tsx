"use client";
import { useActionState, useState } from "react";
import { saveDeliveryOptions } from "@/app/actions/orders";
import { deliveryMethodLabels, deliveryMethods, deliveryZoneLabels, deliveryZones, type DeliveryOption } from "@/lib/orders/delivery";
import { Field, FormError, Submit } from "./Form";

type Row = { id: string; zone: DeliveryOption["zone"]; method: DeliveryOption["method"]; area: string; fee: string; terms: string };
const newId = () => Math.random().toString(36).slice(2, 10);

/** Edit the seller's delivery options. Each row is sent as one JSON field and checked on the server. */
export function DeliveryForm({ current, canEdit }: { current: DeliveryOption[]; canEdit: boolean }) {
  const [state, action] = useActionState(saveDeliveryOptions, undefined);
  const e = state?.errors ?? {};
  const [rows, setRows] = useState<Row[]>(() => current.map((o) => ({ ...o, fee: o.feeMinor == null ? "" : String(o.feeMinor / 100) })));
  const update = (id: string, change: Partial<Row>) => setRows((list) => list.map((r) => (r.id === id ? { ...r, ...change } : r)));
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      {rows.length ? null : <p className="muted">No delivery options yet: buyers can collect, or ask for delivery and agree the cost with you.</p>}
      {rows.map((r, i) => (
        <fieldset key={r.id} className="form delivery-row">
          <legend>Option {i + 1}</legend>
          <input type="hidden" name="deliveryOption" value={JSON.stringify({ id: r.id, zone: r.zone, method: r.method, area: r.area, fee: r.fee, terms: r.terms })} />
          {e[`option${i}`] ? <p className="field-error">{e[`option${i}`]}</p> : null}
          <div className="form-row">
            <Field label="Zone"><select value={r.zone} disabled={!canEdit} onChange={(ev) => update(r.id, { zone: ev.target.value as Row["zone"] })}>{deliveryZones.map((z) => <option key={z} value={z}>{deliveryZoneLabels[z]}</option>)}</select></Field>
            <Field label="Method"><select value={r.method} disabled={!canEdit} onChange={(ev) => update(r.id, { method: ev.target.value as Row["method"] })}>{deliveryMethods.map((m) => <option key={m} value={m}>{deliveryMethodLabels[m]}</option>)}</select></Field>
          </div>
          <Field label="Area" hint="Where this covers, e.g. Nairobi CBD, Westlands and Kilimani, or Nairobi to Nakuru."><input value={r.area} maxLength={200} disabled={!canEdit} onChange={(ev) => update(r.id, { area: ev.target.value })} /></Field>
          <div className="form-row">
            <Field label="Fee" hint="Added to the order. 0 = free. Empty = agreed per order and paid outside Printopia."><input inputMode="decimal" value={r.fee} disabled={!canEdit} onChange={(ev) => update(r.id, { fee: ev.target.value })} /></Field>
            <Field label="Timing and limits (optional)"><input value={r.terms} maxLength={300} placeholder="e.g. Same day if ordered by noon; up to 20 kg" disabled={!canEdit} onChange={(ev) => update(r.id, { terms: ev.target.value })} /></Field>
          </div>
          {canEdit ? <button type="button" className="secondary fit" onClick={() => setRows((list) => list.filter((x) => x.id !== r.id))}>Remove option {i + 1}</button> : null}
        </fieldset>
      ))}
      {canEdit ? <>
        <button type="button" className="secondary fit" disabled={rows.length >= 12} onClick={() => setRows((list) => [...list, { id: newId(), zone: "within_town", method: "motorbike", area: "", fee: "", terms: "" }])}>Add a delivery option</button>
        <Submit>Save delivery options</Submit>
      </> : null}
    </form>
  );
}
