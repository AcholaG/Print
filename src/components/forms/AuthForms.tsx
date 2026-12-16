"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { signIn, signUp } from "@/app/actions/auth";
import { ACCOUNT, regions, type OrgKind } from "@/lib/accounts";
import { Field, FormError, Submit } from "./Form";

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signIn, undefined);
  return (
    <form action={action} className="form card padded auth-card">
      <h1>Sign in</h1>
      <FormError error={state?.error} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email"><input name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} required /></Field>
      <Field label="Password"><input name="password" type="password" autoComplete="current-password" required /></Field>
      <Submit>Sign in</Submit>
      <p className="muted small">New to Print? <Link href="/sign-up">Create an account</Link></p>
    </form>
  );
}

const types: { value: string; label: string; text: string }[] = [
  { value: "printer", label: "Printing business", text: ACCOUNT.printer.blurb },
  { value: "supplier", label: "Supplier", text: ACCOUNT.supplier.blurb },
  { value: "client", label: "Client", text: "Get printing done: post jobs or tenders and compare quotations." },
];

export function SignUpForm({ initialType }: { initialType?: string }) {
  const [state, action] = useActionState(signUp, undefined);
  const v = state?.values;
  const startKind = (v?.kind ?? initialType ?? "printer") as OrgKind | "client";
  const [type, setType] = useState<string>(startKind === "corporate" || startKind === "individual" ? "client" : startKind);
  const [clientKind, setClientKind] = useState<OrgKind>(startKind === "individual" ? "individual" : "corporate");
  const kind: OrgKind = type === "client" ? clientKind : (type as OrgKind);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form card padded auth-card wide">
      <h1>Create your account</h1>
      <FormError error={state?.error} />
      <fieldset className="choice-grid">
        <legend>Account type</legend>
        {types.map((t) => (
          <label key={t.value} className={`choice ${type === t.value ? "on" : ""}`}>
            <input type="radio" name="type" value={t.value} checked={type === t.value} onChange={() => setType(t.value)} />
            <b>{t.label}</b><span>{t.text}</span>
          </label>
        ))}
      </fieldset>
      {type === "client" ? (
        <fieldset className="choice-row">
          <legend>What kind of client?</legend>
          <label><input type="radio" checked={clientKind === "corporate"} onChange={() => setClientKind("corporate")} /> A company or institution (tenders and procurement)</label>
          <label><input type="radio" checked={clientKind === "individual"} onChange={() => setClientKind("individual")} /> An individual (post print jobs)</label>
        </fieldset>
      ) : null}
      <input type="hidden" name="kind" value={kind} />
      {e.kind ? <small className="field-error">{e.kind}</small> : null}
      {kind !== "individual" ? (
        <Field label={kind === "corporate" ? "Company or institution name" : "Business name"} error={e.orgName}><input name="orgName" defaultValue={v?.orgName} maxLength={120} required /></Field>
      ) : <input type="hidden" name="orgName" value="" />}
      <div className="form-row">
        <Field label="Your name" error={e.name}><input name="name" autoComplete="name" defaultValue={v?.name} required /></Field>
        <Field label="Location" error={e.location}><select name="location" defaultValue={v?.location ?? "Nairobi, Kenya"}>{regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
      </div>
      <Field label="Email" error={e.email}><input name="email" type="email" autoComplete="email" defaultValue={v?.email} required /></Field>
      <Field label="Password" error={e.password} hint="At least 10 characters."><input name="password" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Submit>Create {ACCOUNT[kind].label.toLowerCase()} account</Submit>
      <p className="muted small">Already registered? <Link href="/sign-in">Sign in</Link></p>
    </form>
  );
}
