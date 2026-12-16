"use client";
import { useActionState } from "react";
import { requestVerification } from "@/app/actions/moderation";
import { Field, FormError, Submit } from "./Form";

export function VerificationForm() {
  const [state, action] = useActionState(requestVerification, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <h2>Request verification</h2>
      <FormError error={state?.error} />
      <div className="form-row">
        <Field label="Business registration number" error={e.registrationNumber}><input name="registrationNumber" required maxLength={60} defaultValue={v?.registrationNumber} /></Field>
        <Field label="Tax PIN (optional)" error={e.taxPin} hint="e.g. KRA PIN in Kenya"><input name="taxPin" maxLength={30} defaultValue={v?.taxPin} /></Field>
      </div>
      <Field label="Registration certificate" error={e.document} hint="PDF, JPEG, PNG or WebP, up to 5 MB. Only Printopia staff can open it."><input name="document" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" required /></Field>
      <Field label="Anything we should know (optional)" error={e.note}><textarea name="note" rows={3} maxLength={1000} defaultValue={v?.note} /></Field>
      <Submit>Send for review</Submit>
    </form>
  );
}
