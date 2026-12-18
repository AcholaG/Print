"use client";
import { useActionState } from "react";
import { buyPlan } from "@/app/actions/billing";
import { FormError, Submit } from "./Form";

export function PlanForm({ plans, months }: { plans: { id: string; name: string; price: number }[]; months: readonly number[] }) {
  const [state, action] = useActionState(buyPlan, undefined);
  return (
    <form action={action} className="form ws-panel">
      <h2>Upgrade</h2>
      <FormError error={state?.error} />
      <div className="form-row">
        <label className="field"><span>Plan</span><select name="plan">{plans.map((p) => <option key={p.id} value={p.id}>{p.name}: KES {p.price.toLocaleString("en")} a month</option>)}</select></label>
        <label className="field"><span>Months</span><select name="months" defaultValue="1">{months.map((m) => <option key={m} value={m}>{m}</option>)}</select></label>
      </div>
      <p className="muted small">You pay once through Paystack (card or M-Pesa where enabled). The plan doesn’t renew by itself.</p>
      <Submit>Continue to payment</Submit>
    </form>
  );
}
