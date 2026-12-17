"use server";
import { TERMS_VERSION } from "@/lib/legal";
import { acceptedCurrent } from "@/lib/terms";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailOk, requireSession } from "@/lib/auth";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { hashToken } from "@/lib/auth/token";
import { fieldErrors, type FormState } from "@/lib/forms";
import { currentPlan } from "@/lib/plans";
import { canManage, createInvitation } from "@/lib/team";

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  role: z.enum(["admin", "member"]),
});

export async function inviteMember(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  if (s.org.kind === "individual") return { error: "Personal accounts don't have teams." };
  if (!canManage(s)) return { error: "Only an owner or admin can invite people." };
  if (!emailOk(s)) return { error: "Confirm your own email address first." };
  const v = { email: String(form.get("email") ?? ""), role: String(form.get("role") ?? "member") };
  const p = inviteSchema.safeParse(v);
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  const [existing] = await db.select({ x: sql`1` }).from(schema.users).where(sql`lower(${schema.users.email}) = ${p.data.email}`).limit(1);
  const seats = currentPlan(s.org).teamSeats;
  const [{ used }] = (await db.execute(sql`select (select count(*) from memberships where org_id = ${s.org.id}) + (select count(*) from invitations where org_id = ${s.org.id} and accepted_at is null and expires_at > now() and lower(email) <> ${p.data.email}) as used`)).rows as { used: string }[];
  if (Number(used) >= seats) return { error: `Your plan includes ${seats} team members (including pending invitations). A paid plan adds more; see Plan.` , values: v };
  if (existing) return { errors: { email: "This email already has a login on Printopia. Each login belongs to one organization, so ask them to use another address." }, values: v };
  try { await createInvitation(s, p.data.email, p.data.role); } catch { return { error: "We couldn't send the invitation email. Try again shortly." } }
  revalidatePath("/workspace/team");
  return { values: { sent: p.data.email } };
}

export async function revokeInvitation(form: FormData) {
  const s = await requireSession();
  if (!canManage(s)) return;
  const id = z.string().uuid().parse(form.get("id"));
  await db.delete(schema.invitations).where(and(eq(schema.invitations.id, id), eq(schema.invitations.orgId, s.org.id)));
  revalidatePath("/workspace/team");
}

/** Owners change roles. There is always at least one owner: the statement refuses to demote the last one. */
export async function changeRole(form: FormData) {
  const s = await requireSession();
  if (s.role !== "owner") return;
  const userId = z.string().uuid().parse(form.get("userId"));
  const role = z.enum(["owner", "admin", "member"]).parse(form.get("role"));
  await db.execute(sql`
    update memberships set role = ${role}
    where org_id = ${s.org.id} and user_id = ${userId}
      and (${role} = 'owner' or role <> 'owner' or (select count(*) from memberships where org_id = ${s.org.id} and role = 'owner') > 1)`);
  revalidatePath("/workspace/team");
}

/**
 * Remove someone from the team. Their login is deleted with it (each login belongs to one organization);
 * their past posts, quotations and messages stay with the organization. Admins can't remove owners.
 */
export async function removeMember(form: FormData) {
  const s = await requireSession();
  if (!canManage(s)) return;
  const userId = z.string().uuid().parse(form.get("userId"));
  if (userId === s.user.id) return;
  await db.execute(sql`
    delete from users u using memberships m
    where m.user_id = u.id and u.id = ${userId} and m.org_id = ${s.org.id}
      and (m.role <> 'owner' or ${s.role} = 'owner')
      and u.is_admin = false`);
  revalidatePath("/workspace/team");
}

const acceptSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
});

/** Accept an invitation: one statement claims it and creates the login and membership together. */
export async function acceptInvitation(_: FormState, form: FormData): Promise<FormState> {
  const token = String(form.get("token") ?? "");
  const v = { name: String(form.get("name") ?? "") };
  const p = acceptSchema.safeParse({ ...v, password: form.get("password") });
  if (!p.success) return { errors: fieldErrors(p.error), values: v };
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return { error: "This invitation link isn't valid." };
  if (!acceptedCurrent(form)) return { errors: { accept_terms: "Tick the box to accept the Terms of use and Privacy policy." }, values: v };
  const passwordHash = await hashPassword(p.data.password);
  let userId: string | undefined;
  try {
    const res = await db.execute(sql`
      with claim as (
        update invitations set accepted_at = now()
        where token_hash = ${hashToken(token)} and accepted_at is null and expires_at > now()
        returning org_id, email, role
      ), u as (
        insert into users (email, name, password_hash, email_verified_at, terms_version, terms_accepted_at)
        select email, ${p.data.name}, ${passwordHash}, now(), ${TERMS_VERSION}, now() from claim
        returning id
      ), t as (
        insert into terms_acceptances (user_id, version, method) select id, ${TERMS_VERSION}, 'invitation' from u
      )
      insert into memberships (org_id, user_id, role)
      select claim.org_id, u.id, claim.role from claim, u
      returning user_id`);
    userId = (res.rows[0] as { user_id: string } | undefined)?.user_id;
  } catch (e) {
    // Unique email: someone registered this address after the invitation was sent.
    if (String((e as { code?: string })?.code ?? (e as { cause?: { code?: string } })?.cause?.code) === "23505") return { error: "This email already has a login on Printopia." };
    throw e;
  }
  if (!userId) return { error: "This invitation has expired or was already used. Ask for a new one." };
  await createSession(userId);
  redirect("/workspace?joined=1");
}
