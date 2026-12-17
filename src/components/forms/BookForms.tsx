"use client";
import { useActionState, useState } from "react";
import { savePublication, uploadPublicationFile } from "@/app/actions/books";
import { placePublicationOrder } from "@/app/actions/orders";
import { BOOK_TEMPLATES, type PubSpec } from "@/lib/books";
import { money } from "@/lib/format";
import type { DeliveryOption } from "@/lib/orders/delivery";
import { Field, FormError, Submit } from "./Form";
import { DeliveryFields, DeliveryLine, Due, deliveryFee } from "./OrderBuilder";

type Existing = { id: string; template: string; title: string; subtitle: string; contributors: string; edition: string; isbn: string | null; description: string; spec: PubSpec };

/** Details and print spec of a book, magazine, catalogue or brochure. Any printer offering the type can price it. */
export function PublicationForm({ existing, initialType }: { existing?: Existing; initialType?: string }) {
  const [state, action] = useActionState(savePublication, undefined);
  const v = state?.values, e = state?.errors ?? {};
  const val = (k: string, f: string) => v?.[k] ?? f;
  const [type, setType] = useState(existing?.template ?? val("template", initialType ?? BOOK_TEMPLATES[0].id));
  const t = BOOK_TEMPLATES.find((x) => x.id === type) ?? BOOK_TEMPLATES[0];
  const [colour, setColour] = useState(val("colour", existing?.spec.colour ?? "bw"));
  const b = t.book!;
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      {existing ? <input type="hidden" name="id" value={existing.id} /> : null}
      <Field label="What are you printing?">
        <select name="template" key={`type:${type}`} defaultValue={type} onChange={(ev) => setType(ev.target.value)}>{BOOK_TEMPLATES.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      </Field>
      <h2>Details</h2>
      <Field label="Title" error={e.title}><input name="title" required maxLength={200} defaultValue={val("title", existing?.title ?? "")} /></Field>
      <div className="form-row">
        <Field label="Subtitle (optional)" error={e.subtitle}><input name="subtitle" maxLength={200} defaultValue={val("subtitle", existing?.subtitle ?? "")} /></Field>
        <Field label="Edition or issue (optional)" error={e.edition} hint="e.g. 2nd edition, Issue 12, 2027 catalogue"><input name="edition" maxLength={60} defaultValue={val("edition", existing?.edition ?? "")} /></Field>
      </div>
      <Field label="Author, editor or publisher (optional)" error={e.contributors}><input name="contributors" maxLength={300} defaultValue={val("contributors", existing?.contributors ?? "")} /></Field>
      <Field label="ISBN (optional)" error={e.isbn} hint="For books you sell. In Kenya, ISBNs are issued by the Kenya National Library Service. Printers print it on the back cover from your cover file."><input name="isbn" maxLength={20} inputMode="numeric" defaultValue={val("isbn", existing?.isbn ?? "")} /></Field>
      <Field label="Description (optional)" error={e.description} hint="A note for yourself or the printer: audience, deadlines, special finishes."><textarea name="description" rows={3} maxLength={4000} defaultValue={val("description", existing?.description ?? "")} /></Field>
      <h2>Print specification</h2>
      <p className="muted small">{t.description}</p>
      {e.spec ? <p className="field-error">{e.spec}</p> : null}
      <div className="form-row">
        {t.groups.filter((g) => g.role !== "sizes").map((g) => (
          <Field key={`${t.id}:${g.id}`} label={g.role === "choice" ? `${g.label} (optional)` : g.label}>
            <select name={`c:${g.id}`} defaultValue={val(`c:${g.id}`, existing?.template === t.id ? existing.spec.choices[g.id] ?? "" : g.role === "choice" ? "" : g.options[0].id)}>
              {g.role === "choice" ? <option value="">No preference</option> : null}
              {g.options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </Field>
        ))}
      </div>
      <div className="form-row">
        <Field label="Number of pages" hint={`${b.minPages}–${b.maxPages}${b.pageStep > 1 ? `, in steps of ${b.pageStep}` : ""}, counting every printed side inside`}><input name="pages" type="number" required min={b.minPages} max={b.maxPages} step={b.pageStep} defaultValue={val("pages", String(existing?.spec.pages ?? b.minPages))} /></Field>
        <fieldset className="choice-row"><legend>Inside printing</legend>
          {(["bw", "colour", "mixed"] as const).map((c) => <label key={c}><input type="radio" name="colour" value={c} defaultChecked={colour === c} onChange={() => setColour(c)} /> {c === "bw" ? "Black & white" : c === "colour" ? "Colour" : "Mixed"}</label>)}
        </fieldset>
      </div>
      {colour === "mixed" ? <Field label="Pages in colour"><input name="colourPages" type="number" min={1} defaultValue={val("colourPages", String(existing?.spec.colourPages ?? ""))} /></Field> : null}
      {t.requirements ? <p className="muted small">Files: {t.requirements}</p> : null}
      <Submit>{existing ? "Save changes" : "Add to bookshelf"}</Submit>
    </form>
  );
}

/** Upload or replace the interior or cover file. */
export function PublicationFileForm({ publicationId, purpose, current }: { publicationId: string; purpose: "interior" | "cover"; current: string | null }) {
  const [state, action] = useActionState(uploadPublicationFile, undefined);
  return (
    <form action={action} className="form inline-upload">
      <FormError error={state?.error} />
      <input type="hidden" name="publicationId" value={publicationId} />
      <input type="hidden" name="purpose" value={purpose} />
      <Field label={`${current ? "Replace" : "Upload"} ${purpose === "interior" ? "interior (all inside pages)" : "cover (front, spine and back)"}`} hint="PDF preferred; also AI, TIFF, JPEG, PNG or ZIP, up to 40 MB."><input type="file" name="file" required /></Field>
      <Submit className="secondary fit">Upload</Submit>
    </form>
  );
}

/** Confirm an order from the bookshelf: delivery, notes and what's paid now. The server prices it again. */
export function PublicationOrderForm({ publicationId, serviceId, quantity, proof, totalMinor, currency, depositBps, sampleFeeMinor, deliveryOptions }: {
  publicationId: string; serviceId: string; quantity: number; proof: boolean; totalMinor: number; currency: string; depositBps: number; sampleFeeMinor: number | null; deliveryOptions: DeliveryOption[];
}) {
  const [state, action] = useActionState(placePublicationOrder, undefined);
  const [ship, setShip] = useState("collect");
  const [sample, setSample] = useState(false);
  const total = totalMinor + (sample ? sampleFeeMinor ?? 0 : 0) + deliveryFee(deliveryOptions, ship);
  return (
    <form action={action} className="form order-form">
      <FormError error={state?.error} />
      <input type="hidden" name="publicationId" value={publicationId} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="quantity" value={quantity} />
      {proof ? <input type="hidden" name="proof" value="1" /> : null}
      {!proof && sampleFeeMinor != null ? <label className="check"><input type="checkbox" name="sample" value="1" checked={sample} onChange={(ev) => setSample(ev.target.checked)} /> Send me a sample to approve before the run ({sampleFeeMinor ? `+${money(currency, sampleFeeMinor)}` : "free"})</label> : null}
      <DeliveryFields errors={state?.errors ?? {}} options={deliveryOptions} currency={currency} value={ship} onChange={setShip} />
      <div className="order-summary">
        <p><span>{proof ? "Proof copy (1)" : `${quantity.toLocaleString("en")} copies`}</span><b>{money(currency, totalMinor)}</b></p>
        {sample ? <p><span>Sample</span><b>{sampleFeeMinor ? money(currency, sampleFeeMinor) : "Free"}</b></p> : null}
        <DeliveryLine options={deliveryOptions} value={ship} currency={currency} />
        <p className="order-total"><span>Total</span><b>{money(currency, total)}</b></p>
        <Due total={total} currency={currency} depositBps={depositBps} />
      </div>
      <Submit>Place order</Submit>
    </form>
  );
}
