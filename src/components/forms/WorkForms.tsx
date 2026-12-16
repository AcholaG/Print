"use client";
import Link from "next/link";
import { Fragment, useActionState, useState } from "react";
import { createOpportunity, createPost, createProduct, sendMessage, submitBid, submitReview, updateLogo, updateProfile } from "@/app/actions/network";
import { currencies, OPPORTUNITY, POST_KINDS, productCategories, regions, type OpportunityKind } from "@/lib/accounts";
import { Field, FormError, Submit } from "./Form";

type Org = { name: string; location: string; description: string; services: string[]; categories: string[]; website: string | null; phone: string | null };

export function ProfileForm({ org, individual, categories = [] }: { org: Org; individual: boolean; categories?: { slug: string; label: string; hint: string }[] }) {
  const [state, action] = useActionState(updateProfile, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      <Field label={individual ? "Your name" : "Business or organization name"} error={e.name}><input name="name" defaultValue={v?.name ?? org.name} required maxLength={120} /></Field>
      <Field label="Location" error={e.location}><select name="location" defaultValue={v?.location ?? org.location}>{regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
      <Field label="About" error={e.description}><textarea name="description" rows={4} maxLength={1500} defaultValue={v?.description ?? org.description} /></Field>
      {categories.length ? (
        <fieldset className="category-picks">
          <legend>What you do</legend>
          <p className="muted small">Tick every category you offer. Buyers browse companies by these.</p>
          {e.categories ? <p className="field-error">{e.categories}</p> : null}
          <div>{categories.map((c) => (
            <label key={c.slug}><input type="checkbox" name="categories" value={c.slug} defaultChecked={org.categories.includes(c.slug)} /><span><b>{c.label}</b><small className="muted">{c.hint}</small></span></label>
          ))}</div>
        </fieldset>
      ) : null}
      {!individual ? <Field label="Specialities (comma separated)" hint="For example: offset, UV spot, cold foil, Heidelberg Speedmaster." error={e.services}><input name="services" defaultValue={v?.services ?? org.services.join(", ")} /></Field> : <input type="hidden" name="services" value="" />}
      <div className="form-row">
        <Field label="Website" error={e.website}><input name="website" type="url" placeholder="https://" defaultValue={v?.website ?? org.website ?? ""} /></Field>
        <Field label="Phone" error={e.phone}><input name="phone" type="tel" defaultValue={v?.phone ?? org.phone ?? ""} /></Field>
      </div>
      <Submit>Save profile</Submit>
    </form>
  );
}

export function PostForm({ kind, maxPhotos }: { kind: string; maxPhotos: number }) {
  const [state, action] = useActionState(createPost, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      <Field label="Post type" error={e.kind}><select name="kind" defaultValue={state?.values?.kind ?? kind}>{Object.entries(POST_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      <Field label="Content" error={e.body}><textarea name="body" rows={6} maxLength={3000} defaultValue={state?.values?.body} placeholder="Share finished work, new equipment, spare capacity or industry news…" required /></Field>
      <Field label="Photos (optional)" error={e.photos} hint={`Up to ${maxPhotos} JPEG, PNG or WebP images, 4 MB each.`}><input name="photos" type="file" accept="image/jpeg,image/png,image/webp" multiple /></Field>
      <Submit>Publish post</Submit>
    </form>
  );
}

type Shortlisted = { id: string; name: string; location: string; verified: boolean };

export function OpportunityForm({ kinds, kind, location, shortlist }: { kinds: OpportunityKind[]; kind: OpportunityKind; location: string; shortlist?: Shortlisted[] }) {
  const [state, action] = useActionState(createOpportunity, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  const [current, setCurrent] = useState<string>(v?.kind ?? kind);
  const [who, setWho] = useState<string>(v?.visibility ?? "public");
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      <Field label="Type" error={e.kind}><select name="kind" value={current} onChange={(ev) => setCurrent(ev.target.value)}>{kinds.map((k) => <option key={k} value={k}>{OPPORTUNITY[k].label}</option>)}</select></Field>
      {shortlist && current === "tender" ? (
        <fieldset className="who-bids">
          <legend>Who can bid</legend>
          <label className={who === "public" ? "on" : ""}><input type="radio" name="visibility" value="public" checked={who === "public"} onChange={() => setWho("public")} /><span><b>Open tender</b><small className="muted">Listed on Printopia. Any printing business can see it and bid.</small></span></label>
          <label className={who === "invited" ? "on" : ""}><input type="radio" name="visibility" value="invited" checked={who === "invited"} onChange={() => setWho("invited")} /><span><b>Invite only</b><small className="muted">Not listed. Only the businesses you invite can see it and bid.</small></span></label>
          {who === "invited" || shortlist.length ? (
            <div className="who-bids-list">
              <p className="small"><b>{who === "invited" ? "Invite from your shortlist" : "Also invite from your shortlist (optional)"}</b></p>
              {e.invite ? <p className="field-error">{e.invite}</p> : null}
              {shortlist.length ? shortlist.map((o) => (
                <label key={o.id}><input type="checkbox" name="invite" value={o.id} /><span>{o.name}<small className="muted"> · {o.location.split(",")[0]}{o.verified ? " · Verified" : ""}</small></span></label>
              )) : <p className="muted small">Your shortlist is empty. Open a printing business’s profile and choose “Add to shortlist”, then come back. <Link href="/companies?tab=printer">Find printers</Link></p>}
            </div>
          ) : null}
        </fieldset>
      ) : null}
      <Field label="Title" error={e.title}><input name="title" required maxLength={140} defaultValue={v?.title} placeholder="e.g. 5,000 A4 company profiles" /></Field>
      <Field label="Specifications" error={e.specifications}><textarea name="specifications" required rows={6} defaultValue={v?.specifications} placeholder="Size, pages, paper, colours, finishing, proofs, packing and delivery" /></Field>
      <div className="form-row">
        <Field label="Quantity" error={e.quantity}><input name="quantity" required defaultValue={v?.quantity} placeholder="e.g. 5,000 copies" /></Field>
        <Field label="Delivery location" error={e.location}><select name="location" defaultValue={v?.location ?? location}>{regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
      </div>
      <div className="form-row">
        <Field label="Currency" error={e.currency}><select name="currency" defaultValue={v?.currency ?? "KES"}>{currencies.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Budget (optional)" error={e.budget}><input name="budget" inputMode="decimal" defaultValue={v?.budget} /></Field>
      </div>
      <Field label="Quotations close on" error={e.closesOn}><input name="closesOn" type="date" required defaultValue={v?.closesOn} /></Field>
      <Submit>Post request</Submit>
    </form>
  );
}

export function BidForm({ opportunityId, currency, label, existing }: { opportunityId: string; currency: string; label: string; existing?: { amount: string; leadTimeDays: number; details: string } }) {
  const [state, action] = useActionState(submitBid, undefined);
  const v = state?.values;
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form card padded">
      <h2>{existing ? `Update your ${label}` : `Submit a ${label}`}</h2>
      <p className="muted small">Only the buyer sees your {label}. Other bidders never see your price.</p>
      <FormError error={state?.error} />
      <input type="hidden" name="opportunityId" value={opportunityId} />
      <div className="form-row">
        <Field label={`Price (${currency})`} error={e.amount}><input name="amount" inputMode="decimal" required defaultValue={v?.amount ?? existing?.amount} /></Field>
        <Field label="Lead time (days)" error={e.leadTimeDays}><input name="leadTimeDays" type="number" min={1} max={365} required defaultValue={v?.leadTimeDays ?? existing?.leadTimeDays} /></Field>
      </div>
      <Field label="Specifications and terms" error={e.details}><textarea name="details" rows={4} required defaultValue={v?.details ?? existing?.details} /></Field>
      <Submit>{existing ? "Update" : "Send"} {label}</Submit>
    </form>
  );
}

export function ProductForm() {
  const [state, action] = useActionState(createProduct, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form ws-panel">
      <FormError error={state?.error} />
      <Field label="Product or service name" error={e.title}><input name="title" required maxLength={120} defaultValue={state?.values?.title} /></Field>
      <Field label="Category" error={e.category}><select name="category" defaultValue={state?.values?.category}>{productCategories.map((c) => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Description" error={e.description}><textarea name="description" rows={4} maxLength={1500} required defaultValue={state?.values?.description} /></Field>
      <Submit>Save listing</Submit>
    </form>
  );
}

export function MessageForm({ choices, to }: { choices: { id: string; name: string }[]; to?: string }) {
  const [state, action] = useActionState(sendMessage, undefined);
  const e = state?.errors ?? {};
  return (
    <form action={action} className="form card padded" key={to}>
      <FormError error={state?.error} />
      <Field label="To" error={e.to}>
        <select name="to" defaultValue={state?.values?.to ?? to ?? ""} required>
          <option value="" disabled>Choose an organization</option>
          {choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Message" error={e.body}><textarea name="body" rows={4} required defaultValue={state?.values?.body} /></Field>
      <Submit>Send message</Submit>
    </form>
  );
}

export function ReviewForm({ opportunityId, business }: { opportunityId: string; business: string }) {
  const [state, action] = useActionState(submitReview, undefined);
  const e = state?.errors ?? {};
  const rating = state?.values?.rating ?? "";
  return (
    <form action={action} className="form ws-panel" id="review">
      <h2>Rate {business}</h2>
      <p className="muted small">Your rating and comment appear on their profile with your name and this job’s title. One review per job; it can’t be edited later.</p>
      <FormError error={state?.error} />
      <fieldset className="field" aria-describedby={e.rating ? "rating-error" : undefined}>
        <legend>Rating</legend>
        <div className="star-input">{[5, 4, 3, 2, 1].map((n) => (
          <Fragment key={n}><input type="radio" id={`star-${n}`} name="rating" value={n} defaultChecked={rating === String(n)} required /><label htmlFor={`star-${n}`} title={`${n} out of 5`}>★<span className="vh">{n} out of 5</span></label></Fragment>
        ))}</div>
        {e.rating ? <small className="field-error" id="rating-error">{e.rating}</small> : null}
      </fieldset>
      <Field label="Comment (optional)" error={e.body}><textarea name="body" rows={4} maxLength={2000} defaultValue={state?.values?.body ?? ""} placeholder="Quality, delivery, communication…" /></Field>
      <input type="hidden" name="id" value={opportunityId} />
      <Submit>Publish review</Submit>
    </form>
  );
}

export function LogoForm({ logo }: { logo: string | null }) {
  const [state, action] = useActionState(updateLogo, undefined);
  return (
    <form action={action} className="form ws-panel">
      <h2>Logo</h2>
      {state?.values?.saved ? <p className="notice ok" role="status">Logo updated.</p> : null}
      <FormError error={state?.error} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {logo ? <img src={logo} alt="Current logo" width={88} height={88} className="logo-preview" /> : null}
      <Field label="Upload a logo" error={state?.errors?.logo} hint="Square JPEG, PNG or WebP, up to 4 MB."><input name="logo" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
      <div className="inline-actions"><Submit>Upload logo</Submit>{logo ? <button className="secondary" name="remove" value="1">Remove logo</button> : null}</div>
    </form>
  );
}
