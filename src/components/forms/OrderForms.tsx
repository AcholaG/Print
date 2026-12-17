"use client";
import { Fragment, useActionState } from "react";
import { orderFiles, reviewOrder, savePayouts } from "@/app/actions/orders";
import { Field, FormError, Submit } from "./Form";

/** Seller: send a proof or sample photos for approval. Buyer: add more artwork. */
export function OrderFilesForm({ orderId, seller, proofStep }: { orderId: string; seller: boolean; proofStep: boolean }) {
  const [state, action] = useActionState(orderFiles, undefined);
  return (
    <form action={action} className="form ws-panel">
      <h2>{seller ? (proofStep ? "Send a proof or sample for approval" : "Send a file to the buyer") : "Add design files"}</h2>
      {seller && proofStep ? <p className="muted small">Upload the design proof, or photos of the sample. The buyer approves it (or asks for changes) before you print.</p> : null}
      <FormError error={state?.error} />
      <input type="hidden" name="orderId" value={orderId} />
      <Field label="Files" hint="PDF, AI, JPEG, PNG, TIFF, PSD, EPS, CorelDRAW or ZIP, up to 40 MB each (5 files)."><input type="file" name="files" multiple required /></Field>
      <Field label="Note (optional)"><textarea name="note" rows={2} maxLength={1000} /></Field>
      <Submit>{seller && proofStep ? "Send for approval" : "Upload"}</Submit>
    </form>
  );
}

export function OrderReviewForm({ orderId, business }: { orderId: string; business: string }) {
  const [state, action] = useActionState(reviewOrder, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel" id="review">
      <h2>Rate {business}</h2>
      <p className="muted small">Your rating and comment appear on their profile with your name and this order’s title. One review per order.</p>
      <FormError error={state?.error} />
      <input type="hidden" name="orderId" value={orderId} />
      <fieldset className="field">
        <legend>Rating</legend>
        <div className="star-input">{[5, 4, 3, 2, 1].map((n) => (
          <Fragment key={n}><input type="radio" id={`ostar-${n}`} name="rating" value={n} required /><label htmlFor={`ostar-${n}`} title={`${n} out of 5`}>★<span className="vh">{n} out of 5</span></label></Fragment>
        ))}</div>
        {e.rating ? <small className="field-error">{e.rating}</small> : null}
      </fieldset>
      <Field label="Comment (optional)"><textarea name="body" rows={3} maxLength={2000} placeholder="Quality, delivery, communication…" /></Field>
      <Submit>Publish review</Submit>
    </form>
  );
}

export function PayoutForm({ banks, current }: { banks: { name: string; code: string }[]; current: string | null }) {
  const [state, action] = useActionState(savePayouts, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <h2>{current ? "Change payout account" : "Set up payouts"}</h2>
      <FormError error={state?.error} />
      <Field label="Bank" error={e.bank}><select name="bank" required defaultValue={state?.values?.bank ?? current ?? ""}><option value="" disabled>Choose your bank</option>{banks.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}</select></Field>
      <Field label="Account number" error={e.account}><input name="account" inputMode="numeric" autoComplete="off" required defaultValue={state?.values?.account} /></Field>
      <Submit>Save payout account</Submit>
    </form>
  );
}
