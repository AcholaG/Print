"use client";
import { useActionState } from "react";
import { acceptInvitation, inviteMember } from "@/app/actions/team";
import { Field, FormError, Submit } from "./Form";
import { TermsCheckbox } from "./AuthForms";

export function InviteForm() {
  const [state, action] = useActionState(inviteMember, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <h2>Invite someone</h2>
      {state?.values?.sent ? <p className="notice ok" role="status">Invitation sent to {state.values.sent}.</p> : null}
      <FormError error={state?.error} />
      <div className="form-row">
        <Field label="Email" error={e.email}><input name="email" type="email" required defaultValue={state?.values?.sent ? "" : state?.values?.email} /></Field>
        <Field label="Role" error={e.role} hint="Admins also manage the team, profile and plan."><select name="role" defaultValue={state?.values?.role ?? "member"}><option value="member">Member</option><option value="admin">Admin</option></select></Field>
      </div>
      <Submit>Send invitation</Submit>
    </form>
  );
}

export function AcceptInviteForm({ token, email, orgName }: { token: string; email: string; orgName: string }) {
  const [state, action] = useActionState(acceptInvitation, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form card padded auth-card">
      <h1>Join {orgName}</h1>
      <p className="muted">Create your login for {email}.</p>
      <FormError error={state?.error} />
      <input type="hidden" name="token" value={token} />
      <Field label="Your name" error={e.name}><input name="name" autoComplete="name" required defaultValue={state?.values?.name} /></Field>
      <Field label="Password" error={e.password} hint="At least 10 characters."><input name="password" type="password" autoComplete="new-password" minLength={10} required /></Field>
      <TermsCheckbox error={e.accept_terms} />
      <Submit>Join {orgName}</Submit>
    </form>
  );
}
