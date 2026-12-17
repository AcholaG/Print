"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { acceptTerms, changePassword, forgotPassword, resendVerification, resetPassword, signIn, signUp, updateAccount } from "@/app/actions/auth";
import { TERMS_VERSION } from "@/lib/legal";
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
      <p className="muted small"><Link href="/forgot-password">Forgot your password?</Link></p>
      <p className="muted small">New to Printopia? <Link href="/sign-up">Create an account</Link></p>
    </form>
  );
}

const types: { value: string; label: string; text: string }[] = [
  { value: "printer", label: "Printing business", text: ACCOUNT.printer.blurb },
  { value: "supplier", label: "Supplier", text: ACCOUNT.supplier.blurb },
  { value: "client", label: "Client", text: "Get printing done: post jobs or tenders and compare quotations." },
];

export function SignUpForm({ initialType, intent }: { initialType?: string; intent?: "quote" }) {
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
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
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
      <TermsCheckbox error={e.accept_terms} />
      <Submit>Create {ACCOUNT[kind].label.toLowerCase()} account</Submit>
      <p className="muted small">Already registered? <Link href="/sign-in">Sign in</Link></p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPassword, undefined);
  if (state?.values?.sent) return (
    <div className="card padded auth-card"><h1>Check your email</h1><p>If {state.values.email} has an account, we have sent a link to reset the password. It works for one hour.</p><p className="muted small"><Link href="/sign-in">Back to sign in</Link></p></div>
  );
  return (
    <form action={action} className="form card padded auth-card">
      <h1>Reset your password</h1>
      <p className="muted">Enter the email you signed up with and we’ll send you a link.</p>
      <FormError error={state?.error} />
      <Field label="Email" error={state?.errors?.email}><input name="email" type="email" autoComplete="email" defaultValue={state?.values?.email} required /></Field>
      <Submit>Send reset link</Submit>
      <p className="muted small"><Link href="/sign-in">Back to sign in</Link></p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPassword, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form card padded auth-card">
      <h1>Choose a new password</h1>
      <FormError error={state?.error} />
      <input type="hidden" name="token" value={token} />
      <Field label="New password" error={e.password} hint="At least 10 characters."><input name="password" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Field label="Confirm new password" error={e.confirm}><input name="confirm" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Submit>Save password and sign in</Submit>
    </form>
  );
}

export function ResendVerification() {
  const [state, action] = useActionState(() => resendVerification(), undefined);
  return (
    <form action={action} className="form">
      <FormError error={state?.error} />
      {state?.values?.sent ? <p className="notice ok" role="status">Sent. Check your inbox (and spam folder) for the link.</p> : null}
      <Submit className="secondary fit">Send the confirmation link again</Submit>
    </form>
  );
}

export function AccountForm({ name, notifications }: { name: string; notifications: boolean }) {
  const [state, action] = useActionState(updateAccount, undefined);
  return (
    <form action={action} className="form ws-panel">
      <h2>Your details</h2>
      {state?.values?.saved ? <p className="notice ok" role="status">Saved.</p> : null}
      <Field label="Your name" error={state?.errors?.name}><input name="name" defaultValue={state?.values?.name ?? name} required maxLength={120} /></Field>
      <label className="check"><input type="checkbox" name="notifications" defaultChecked={notifications} /> Email me about new quotations, awards, messages and reviews</label>
      <Submit>Save</Submit>
    </form>
  );
}

export function PasswordForm({ first = false }: { first?: boolean }) {
  const [state, action] = useActionState(changePassword, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className={first ? "form" : "form ws-panel"}>
      {first ? null : <h2>Password</h2>}
      {state?.values?.saved ? <p className="notice ok" role="status">Password changed. Other devices have been signed out.</p> : null}
      <Field label={first ? "Temporary password" : "Current password"} error={e.current}><input name="current" type="password" autoComplete="current-password" required /></Field>
      <Field label="New password" error={e.password} hint="At least 10 characters."><input name="password" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <Submit>{first ? "Save my new password" : "Change password"}</Submit>
    </form>
  );
}

/** Required agreement. Sends the version shown, so the server records exactly what was accepted. */
export function TermsCheckbox({ error }: { error?: string }) {
  return (
    <label className={`terms-check ${error ? "has-error" : ""}`}>
      <input type="checkbox" name="accept_terms" value={TERMS_VERSION} required />
      <span>I agree to the <Link href="/terms" target="_blank">Terms of use</Link> and have read the <Link href="/privacy" target="_blank">Privacy policy</Link>.{error ? <small className="field-error">{error}</small> : null}</span>
    </label>
  );
}

export function AcceptTermsForm({ next, updated }: { next: string; updated: boolean }) {
  const [state, action] = useActionState(acceptTerms, undefined);
  return (
    <form action={action} className="form card padded auth-card">
      <h1>{updated ? "We’ve updated our terms" : "Please accept our terms"}</h1>
      <p className="muted">{updated ? "Please read the updated Terms of use and Privacy policy and accept them to continue." : "Before you continue, please read and accept the Terms of use and Privacy policy."}</p>
      <input type="hidden" name="next" value={next} />
      <TermsCheckbox error={state?.errors?.accept_terms} />
      <Submit>Accept and continue</Submit>
    </form>
  );
}
