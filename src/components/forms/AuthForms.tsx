"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Building2, CheckCircle2, PackageOpen, Printer, UserRound, type LucideIcon } from "lucide-react";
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

// Four distinct account types, each with its own icon and colour, so individuals and organizations can't be confused.
const types: { value: OrgKind; label: string; text: string; icon: LucideIcon; tone: string }[] = [
  { value: "individual", label: "Individual", text: "For yourself: personal print jobs like T-shirts, cards, banners, booklets and event printing.", icon: UserRound, tone: "tone-individual" },
  { value: "corporate", label: "Company or institution", text: "Businesses, schools, churches, NGOs and government: tenders, procurement and Print on Demand for your team.", icon: Building2, tone: "tone-corporate" },
  { value: "printer", label: "Printing business", text: ACCOUNT.printer.blurb, icon: Printer, tone: "tone-printer" },
  { value: "supplier", label: "Supplier", text: ACCOUNT.supplier.blurb, icon: PackageOpen, tone: "tone-supplier" },
];

export function SignUpForm({ initialType, intent }: { initialType?: string; intent?: "quote" }) {
  const [state, action] = useActionState(signUp, undefined);
  const v = state?.values;
  const wanted = v?.kind ?? (initialType === "client" ? "corporate" : initialType);
  const [kind, setKind] = useState<OrgKind | null>(types.some((t) => t.value === wanted) ? (wanted as OrgKind) : null);
  const current = types.find((t) => t.value === kind);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form card padded auth-card wide">
      <h1>Create your account</h1>
      <FormError error={state?.error} />
      <fieldset className="signup-types">
        <legend>Who is signing up?</legend>
        {types.map((t) => (
          <label key={t.value} className={`signup-type ${t.tone} ${kind === t.value ? "on" : ""}`}>
            <input type="radio" name="kind" value={t.value} checked={kind === t.value} onChange={() => setKind(t.value)} />
            <span className="signup-icon" aria-hidden><t.icon size={24} strokeWidth={1.8} /></span>
            <span className="signup-text"><b>{t.label}</b><span>{t.text}</span></span>
            {kind === t.value ? <CheckCircle2 className="signup-check" size={20} aria-hidden /> : null}
          </label>
        ))}
      </fieldset>
      {intent ? <input type="hidden" name="intent" value={intent} /> : null}
      {e.kind ? <small className="field-error">{e.kind}</small> : null}
      {!kind || !current ? <p className="muted">Choose who is signing up to continue. <Link href="/sign-in">Already registered? Sign in</Link></p> : <>
      <p className={`signup-as ${current.tone}`}><current.icon size={16} aria-hidden /> Signing up as {kind === "individual" ? "an individual" : `a ${current.label.toLowerCase()}`}</p>
      {kind !== "individual" ? (
        <Field label={kind === "corporate" ? "Company or institution name" : "Business name"} error={e.orgName}><input name="orgName" defaultValue={v?.orgName} maxLength={120} required /></Field>
      ) : <input type="hidden" name="orgName" value="" />}
      <div className="form-row">
        <Field label={kind === "individual" ? "Your full name" : "Your name"} error={e.name}><input name="name" autoComplete="name" defaultValue={v?.name} required /></Field>
        <Field label="Location" error={e.location}><select name="location" defaultValue={v?.location ?? "Nairobi, Kenya"}>{regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
      </div>
      <Field label={kind === "individual" ? "Email" : "Work email"} error={e.email}><input name="email" type="email" autoComplete="email" defaultValue={v?.email} required /></Field>
      <Field label="Password" error={e.password} hint="At least 10 characters."><input name="password" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <TermsCheckbox error={e.accept_terms} />
      <Submit>Create {ACCOUNT[kind].label.toLowerCase()} account</Submit>
      <p className="muted small">Already registered? <Link href="/sign-in">Sign in</Link></p>
      </>}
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
