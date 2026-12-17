"use client";

import { useState } from "react";
import {
  deliveryMethodLabels, deliveryMethods, deliveryOptionsFor, deliveryZoneLabels, deliveryZones,
  serviceLabels, serviceTypes, serviceUnitLabels, serviceUnits, type ProductOffer,
} from "@/lib/catalogue";
import { Field } from "./Form";

const asInput = (minor: number | null) => minor === null ? "" : String(minor / 100);

export function ListingOptions({ offer, errors }: { offer?: ProductOffer | null; errors: Record<string, string> }) {
  const [services, setServices] = useState(() => (offer?.services ?? []).map(({ rateMinor, ...service }, id) => ({ ...service, rate: asInput(rateMinor), id })));
  const [delivery, setDelivery] = useState(() => deliveryOptionsFor(offer).map(({ feeMinor, ...option }, id) => ({ ...option, fee: asInput(feeMinor), id })));
  const [nextId, setNextId] = useState(services.length + delivery.length);
  type ServiceRow = typeof services[number];
  type DeliveryRow = typeof delivery[number];
  const updateService = (id: number, changes: Partial<ServiceRow>) => setServices((rows) => rows.map((row) => row.id === id ? { ...row, ...changes } : row));
  const updateDelivery = (id: number, changes: Partial<DeliveryRow>) => setDelivery((rows) => rows.map((row) => row.id === id ? { ...row, ...changes } : row));
  return <>
    <fieldset className="form">
      <legend>Additional services</legend>
      {errors.serviceOption ? <p className="field-error">{errors.serviceOption}</p> : null}
      {services.map(({ id, ...row }, index) => (
        <fieldset key={id} className="form ws-panel">
          <legend>Service {index + 1}</legend>
          <input type="hidden" name="serviceOption" value={JSON.stringify(row)} />
          {errors[`serviceOption-${index}`] ? <p className="field-error">{errors[`serviceOption-${index}`]}</p> : null}
          <div className="form-row">
            <Field label="Service type"><select value={row.type} onChange={(event) => {
              const type = event.target.value as ServiceRow["type"];
              updateService(id, { type, unit: type === "sticker_application" ? "square_metre" : "job" });
            }}>{serviceTypes.map((type) => <option key={type} value={type}>{serviceLabels[type]}</option>)}</select></Field>
            <Field label="Pricing unit"><select value={row.unit} onChange={(event) => updateService(id, { unit: event.target.value as ServiceRow["unit"] })}>{serviceUnits.map((unit) => <option key={unit} value={unit}>Per {serviceUnitLabels[unit]}</option>)}</select></Field>
          </div>
          {row.type === "other" ? <Field label="Service name"><input required minLength={2} maxLength={80} value={row.name} onChange={(event) => updateService(id, { name: event.target.value })} /></Field> : null}
          <div className="form-row">
            <Field label="Rate (optional)" hint="In the listing’s currency. Leave blank to quote."><input inputMode="decimal" value={row.rate} onChange={(event) => updateService(id, { rate: event.target.value })} /></Field>
            <Field label="Service terms (optional)"><input maxLength={300} value={row.terms} onChange={(event) => updateService(id, { terms: event.target.value })} placeholder="e.g. Glass and smooth walls only" /></Field>
          </div>
          <button className="secondary fit" type="button" onClick={() => setServices((rows) => rows.filter((item) => item.id !== id))}>Remove service {index + 1}</button>
        </fieldset>
      ))}
      <button className="secondary fit" type="button" disabled={services.length >= 12} onClick={() => { setServices((rows) => [...rows, { id: nextId, type: "branding", name: "", unit: "job", rate: "", terms: "" }]); setNextId(nextId + 1); }}>Add a service</button>
    </fieldset>
    <fieldset className="form">
      <legend>Delivery options</legend>
      {errors.deliveryOption ? <p className="field-error">{errors.deliveryOption}</p> : null}
      {delivery.map(({ id, ...row }, index) => (
        <fieldset key={id} className="form ws-panel">
          <legend>Delivery option {index + 1}</legend>
          <input type="hidden" name="deliveryOption" value={JSON.stringify(row)} />
          {errors[`deliveryOption-${index}`] ? <p className="field-error">{errors[`deliveryOption-${index}`]}</p> : null}
          <div className="form-row">
            <Field label="Delivery zone"><select value={row.zone} onChange={(event) => updateDelivery(id, { zone: event.target.value as DeliveryRow["zone"] })}>{deliveryZones.map((zone) => <option key={zone} value={zone}>{deliveryZoneLabels[zone]}</option>)}</select></Field>
            <Field label="Delivery method"><select value={row.method} onChange={(event) => updateDelivery(id, { method: event.target.value as DeliveryRow["method"] })}>{deliveryMethods.map((method) => <option key={method} value={method}>{deliveryMethodLabels[method]}</option>)}</select></Field>
          </div>
          <Field label="Delivery area"><input required minLength={2} maxLength={200} value={row.area} onChange={(event) => updateDelivery(id, { area: event.target.value })} placeholder="e.g. Nairobi CBD or Nairobi to Nakuru" /></Field>
          <div className="form-row">
            <Field label="Delivery fee (optional)" hint="Use 0 for free delivery or leave blank to quote."><input inputMode="decimal" value={row.fee} onChange={(event) => updateDelivery(id, { fee: event.target.value })} /></Field>
            <Field label="Timing and terms (optional)"><input maxLength={400} value={row.terms} onChange={(event) => updateDelivery(id, { terms: event.target.value })} placeholder="e.g. Same day, parcels up to 10 kg" /></Field>
          </div>
          <button className="secondary fit" type="button" onClick={() => setDelivery((rows) => rows.filter((item) => item.id !== id))}>Remove delivery option {index + 1}</button>
        </fieldset>
      ))}
      <button className="secondary fit" type="button" disabled={delivery.length >= 12} onClick={() => { setDelivery((rows) => [...rows, { id: nextId, zone: "within_town", method: "motorbike", area: "", fee: "", terms: "" }]); setNextId(nextId + 1); }}>Add a delivery option</button>
    </fieldset>
  </>;
}
