"use client";
import { useActionState, useState } from "react";
import { MAX_TIERS, type ProductOffer } from "@/lib/catalogue";
import { saveProduct, saveService } from "@/app/actions/catalog";
import { currencies, productCategories } from "@/lib/accounts";
import { combos, fromLabel, optKey, type Pricing } from "@/lib/catalog/pricing";
import type { Template } from "@/lib/catalog/templates";
import { Field, FormError, Submit } from "./Form";

const amount = (minor: number | null | undefined) => (minor == null ? "" : String(minor / 100));

type ExistingService = { id: string; title: string; description: string; currency: string; leadTimeDays: number; designFeeMinor: number | null; sampleFeeMinor: number | null; active: boolean; pricing: Pricing };

/**
 * A printer's prices for one template. Every price box left empty means "not offered".
 *  - variant options: one price per combination (per piece, or per m²/ft² for sizes made to measure)
 *  - extras: a surcharge per piece; 0 = included
 *  - free choices: tick what you offer
 *  - sizes (clothing): tick by giving a surcharge, 0 = no extra
 *  - books: per-page prices, black & white and colour
 */
export function ServiceForm({ template: t, existing }: { template: Template; existing?: ExistingService }) {
  const [state, action] = useActionState(saveService, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  const val = (name: string, fallback: string) => v?.[name] ?? fallback;
  const p = existing?.pricing;
  const list = combos(t);
  const runQtys = (p?.runs.length ? p.runs.map((r) => r.qty) : t.quantity.runs ?? []).slice(0, 10);
  const showRuns = runQtys.length > 0 && t.kind !== "book";
  const rateLabel = t.kind === "area" ? fromLabel(t) : t.kind === "box" ? "per m² of flat board" : "per piece";
  const box = (name: string, fallback: number | null | undefined, placeholder = "Not offered") => (
    <input name={name} inputMode="decimal" placeholder={placeholder} defaultValue={val(name, amount(fallback))} className={e[name] ? "bad" : undefined} />
  );
  return (
    <form action={action} className="form ws-panel service-form">
      <FormError error={state?.error} />
      <input type="hidden" name="template" value={t.id} />
      {existing ? <input type="hidden" name="id" value={existing.id} /> : null}
      <div className="form-row">
        <Field label="Name shown to clients" error={e.title}><input name="title" maxLength={120} defaultValue={val("title", existing?.title ?? t.name)} /></Field>
        <Field label="Currency" error={e.currency}><select name="currency" defaultValue={val("currency", existing?.currency ?? "KES")}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <Field label="Description (optional)" error={e.description}><textarea name="description" rows={3} maxLength={1500} defaultValue={val("description", existing?.description ?? "")} placeholder="What’s included, turnaround, finishing, delivery areas…" /></Field>

      <h3>Prices <span className="muted small">leave a box empty if you don’t offer it</span></h3>
      {e.prices ? <p className="field-error">{e.prices}</p> : null}
      {t.kind === "area" ? <p className="muted small">Clients enter width × height in {t.area!.unit} ({t.area!.minW}–{t.area!.maxW} × {t.area!.minH}–{t.area!.maxH}). You set the price {fromLabel(t)}.</p> : null}
      {t.kind === "box" ? <p className="muted small">Clients enter length × width × height in cm. The flat sheet (sides, glue flap and tuck flaps) is worked out for them; you set the price per m² of board.</p> : null}

      {t.kind !== "book" ? (
        <fieldset className="price-group">
          <legend>{list.length > 1 ? `Price ${rateLabel} for each combination` : `Price ${rateLabel}`}</legend>
          {list.map((c) => <label key={c.key}><span>{c.label || t.name}</span>{box(`v:${c.key}`, p?.variants[c.key])}</label>)}
        </fieldset>
      ) : null}

      {t.groups.filter((g) => g.role === "page").map((g) => (
        <fieldset key={g.id} className="price-group pages">
          <legend>{g.label}: price per page</legend>
          <div className="price-head"><span /><small>Black & white</small><small>Colour</small></div>
          {g.options.map((o) => { const k = optKey(g.id, o.id); return <label key={k}><span>{o.label}</span>{box(`pg:${k}:bw`, p?.pages[k]?.bw)}{box(`pg:${k}:colour`, p?.pages[k]?.colour)}</label>; })}
        </fieldset>
      ))}

      {t.groups.filter((g) => g.role === "addon" || g.role === "areaAddon" || g.role === "sizes").map((g) => (
        <fieldset key={g.id} className="price-group">
          <legend>{g.label}: {g.role === "sizes" ? "extra per piece for each size you offer (0 = no extra)" : g.role === "areaAddon" ? `extra ${fromLabel(t)} (0 = included)` : `extra ${t.kind === "book" ? "per copy" : "per piece"} (0 = included)`}</legend>
          {g.options.map((o) => { const k = optKey(g.id, o.id); return <label key={k}><span>{o.label}</span>{box(`a:${k}`, p?.addons[k])}</label>; })}
        </fieldset>
      ))}

      {t.groups.filter((g) => g.role === "choice").map((g) => (
        <fieldset key={g.id} className="price-group choices">
          <legend>{g.label}: tick what you offer</legend>
          <div>{g.options.map((o) => { const k = optKey(g.id, o.id); return <label key={k} className="check"><input type="checkbox" name={`c:${k}`} value="1" defaultChecked={v ? v[`c:${k}`] === "1" : p ? !!p.choices[k] : true} /> {o.label}</label>; })}</div>
        </fieldset>
      ))}

      {showRuns ? (
        <fieldset className="price-group runs">
          <legend>Print runs (optional): total price for a fixed quantity</legend>
          <p className="muted small">If you price runs, clients choose one of these quantities and pay the run price (plus any extras). Leave the whole table empty to price per piece instead.</p>
          {e.runs ? <p className="field-error">{e.runs}</p> : null}
          <div className="table-scroll"><table className="ws-table runs-table">
            <thead><tr><th scope="col">Combination</th>{runQtys.map((q, i) => <th key={i} scope="col"><input name={`rq${i}`} type="number" min={1} defaultValue={val(`rq${i}`, String(q))} aria-label={`Run ${i + 1} quantity`} /></th>)}</tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.key}><th scope="row">{c.label || t.name}</th>{runQtys.map((q, i) => { const r = p?.runs.find((x) => x.qty === q); return <td key={i}>{box(`r${i}:${c.key}`, r?.prices[c.key], "—")}</td>; })}</tr>
            ))}</tbody>
          </table></div>
        </fieldset>
      ) : null}

      <div className="form-row three">
        <Field label="Minimum order" error={e.minQty}><input name="minQty" type="number" min={1} defaultValue={val("minQty", String(p?.minQty ?? t.quantity.min))} /></Field>
        <Field label="Maximum order (optional)" error={e.maxQty}><input name="maxQty" type="number" min={1} defaultValue={val("maxQty", p ? (p.maxQty ? String(p.maxQty) : "") : t.quantity.max ? String(t.quantity.max) : "")} /></Field>
        <Field label="Order in steps of" error={e.qtyStep}><input name="qtyStep" type="number" min={1} defaultValue={val("qtyStep", String(p?.qtyStep ?? t.quantity.step ?? 1))} /></Field>
      </div>
      <fieldset className="price-group tiers">
        <legend>Quantity discounts (optional, when not using print runs)</legend>
        {e.tiers ? <p className="field-error">{e.tiers}</p> : null}
        {[0, 1, 2, 3].map((i) => (
          <label key={i}><span>From</span><input name={`tierQty${i}`} type="number" min={2} placeholder="e.g. 100" defaultValue={val(`tierQty${i}`, p?.tiers[i] ? String(p.tiers[i].minQty) : "")} /><span>{t.kind === "book" ? "copies" : "pieces"},</span><input name={`tierPct${i}`} inputMode="decimal" placeholder="%" defaultValue={val(`tierPct${i}`, p?.tiers[i] ? String(p.tiers[i].discountBps / 100) : "")} /><span>% off</span></label>
        ))}
      </fieldset>
      <Field label={`Base charge per ${t.kind === "book" ? "copy" : "piece"} (optional)`} error={e.base} hint="Added to every piece on top of the prices above, e.g. a handling or setup charge per piece."><input name="base" inputMode="decimal" defaultValue={val("base", amount(p?.base || null))} /></Field>
      <div className="form-row three">
        <Field label="Turnaround (working days)" error={e.leadTimeDays}><input name="leadTimeDays" type="number" min={0} max={365} defaultValue={val("leadTimeDays", String(existing?.leadTimeDays ?? 3))} /></Field>
        {t.artwork !== "none" ? <Field label="Design fee (optional)" error={e.designFee} hint="Empty: you don’t design for clients."><input name="designFee" inputMode="decimal" defaultValue={val("designFee", amount(existing?.designFeeMinor))} /></Field> : null}
        <Field label="Sample fee (optional)" error={e.sampleFee} hint="0: free samples. Empty: no samples."><input name="sampleFee" inputMode="decimal" defaultValue={val("sampleFee", amount(existing?.sampleFeeMinor))} /></Field>
      </div>
      <Field label="Photo (optional)" error={e.photo} hint="JPEG, PNG or WebP up to 4 MB. Shown on the service card."><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
      <label className="check"><input type="checkbox" name="active" value="1" defaultChecked={existing?.active ?? true} onChange={(ev) => { const h = ev.currentTarget.form?.elements.namedItem("active_off") as HTMLInputElement | null; if (h) h.disabled = ev.currentTarget.checked; }} /> Show this service to clients</label>
      <input type="hidden" name="active" value="0" id="active_off" disabled={existing?.active ?? true} />
      <Submit>Save service</Submit>
    </form>
  );
}

type ExistingProduct = { id: string; title: string; category: string; description: string; unitLabel: string; currency: string; priceMinor: number | null; stock: number | null; minQty: number; active: boolean; offer?: ProductOffer | null };

type TierRow = { id: number; channel: string; size: string; grade: string; min: string; price: string };
const MAX_TIER_ROWS = MAX_TIERS;

/**
 * Retail/wholesale price rows, added one at a time from the faint row at the bottom (and removed with ×). Inputs are
 * uncontrolled with stable keys, so removing a row keeps the others as typed. Names are by position (t0…, t1…) and
 * tierRows says how many there are; the server reads exactly those.
 */
function TierRows({ initial }: { initial: Omit<TierRow, "id">[] }) {
  const [rows, setRows] = useState<TierRow[]>(() => (initial.length ? initial : [{ channel: "retail", size: "", grade: "", min: "", price: "" }]).map((r, id) => ({ ...r, id })));
  const [next, setNext] = useState(rows.length);
  const add = () => {
    if (rows.length >= MAX_TIER_ROWS) return;
    const last = rows[rows.length - 1];
    // A new row starts like the one above (same size and grade), the usual next step being a bigger quantity.
    setRows([...rows, { id: next, channel: last?.channel ?? "retail", size: last?.size ?? "", grade: last?.grade ?? "", min: "", price: "" }]);
    setNext(next + 1);
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-tier-row="${next}"] input[name$="min"]`)?.focus());
  };
  return (
    <>
      <input type="hidden" name="tierRows" value={rows.length} />
      {rows.length ? <div className="tier-row tier-head" aria-hidden="true"><span>Channel</span><span>Size</span><span>Grade</span><span>From qty</span><span>Unit price</span><span /></div> : null}
      {rows.map((r, i) => (
        <div className="tier-row" key={r.id} data-tier-row={r.id}>
          <select name={`t${i}ch`} aria-label={`Row ${i + 1}: channel`} defaultValue={r.channel}><option value="retail">Retail</option><option value="wholesale">Wholesale</option></select>
          <input name={`t${i}size`} aria-label={`Row ${i + 1}: size`} placeholder="Size, e.g. A4" maxLength={80} defaultValue={r.size} />
          <input name={`t${i}grade`} aria-label={`Row ${i + 1}: grade`} placeholder="Grade, e.g. 80 gsm" maxLength={80} defaultValue={r.grade} />
          <input name={`t${i}min`} aria-label={`Row ${i + 1}: from quantity`} type="number" min={1} placeholder="From qty" defaultValue={r.min} />
          <input name={`t${i}price`} aria-label={`Row ${i + 1}: unit price`} inputMode="decimal" placeholder="Unit price" defaultValue={r.price} />
          <button type="button" className="tier-remove" aria-label={`Remove row ${i + 1}`} title="Remove this row" onClick={() => setRows(rows.filter((x) => x.id !== r.id))}>×</button>
        </div>
      ))}
      {rows.length < MAX_TIER_ROWS ? (
        <button type="button" className="tier-add" onClick={add}>
          <span className="tier-add-label">+ Add a row</span>
          <span className="tier-row tier-ghost" aria-hidden="true"><span>Retail</span><span>Size</span><span>Grade</span><span>From qty</span><span>Unit price</span><span /></span>
        </button>
      ) : <p className="muted small">That’s the maximum of {MAX_TIER_ROWS} rows for one product.</p>}
    </>
  );
}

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
        <Field label="Price per unit" error={e.price} hint="Leave empty to list without a price (buyers then message you), or use the price tiers below."><input name="price" inputMode="decimal" defaultValue={val("price", amount(existing?.priceMinor))} /></Field>
        <Field label="Unit" error={e.unitLabel} hint="ream, roll, kg, box, piece…"><input name="unitLabel" maxLength={30} defaultValue={val("unitLabel", existing?.unitLabel ?? "piece")} /></Field>
      </div>
      <fieldset className="price-tiers">
        <legend>Retail and wholesale prices (optional)</legend>
        <p className="muted small">Price by size and grade, and from a minimum quantity, e.g. retail from 1 ream, wholesale from 50 reams. Buyers pick a size and grade; the price is the highest tier their quantity reaches. Leave empty to use the single price above.</p>
        {e.tiers ? <p className="field-error">{e.tiers}</p> : null}
        <TierRows key={JSON.stringify(v ?? null)} initial={v?.tierRows != null
          ? Array.from({ length: Number(v.tierRows) || 0 }, (_, i) => ({ channel: v[`t${i}ch`] ?? "retail", size: v[`t${i}size`] ?? "", grade: v[`t${i}grade`] ?? "", min: v[`t${i}min`] ?? "", price: v[`t${i}price`] ?? "" }))
          : (existing?.offer?.tiers ?? []).map((t) => ({ channel: t.channel, size: t.size, grade: t.grade, min: String(t.minQuantity), price: amount(t.unitPriceMinor) }))} />
      </fieldset>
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
