"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema } from "@/db";
import { canPost, regions } from "@/lib/accounts";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
import { requireSession, requireSignedIn } from "@/lib/auth";
import { acceptedCurrent, acceptTermsSql } from "@/lib/terms";
import { TERMS_VERSION } from "@/lib/legal";
import { consumeToken, recentlySent, sendPasswordReset, sendVerification } from "@/lib/email/account";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { slugify } from "@/lib/format";
import { fieldErrors, values, type FormState } from "@/lib/forms";

const signUpSchema = z.object({
  kind: z.enum(["printer", "supplier", "corporate", "individual"], { message: "Choose your account type." }),
  name: z.string().trim().min(2, "Enter your name.").max(120),
  orgName: z.string().trim().max(120),
  location: z.enum(regions as [string, ...string[]], { message: "Choose a location." }),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
}).refine((v) => v.kind === "individual" || v.orgName.length >= 2, { path: ["orgName"], message: "Enter the business or organization name." });

async function uniqueSlug(name: string) {
  const base = slugify(name);
  const taken = await db.select({ slug: schema.organizations.slug }).from(schema.organizations)
    .where(sql`${schema.organizations.slug} = ${base} or ${schema.organizations.slug} like ${`${base}-%`}`);
  const used = new Set(taken.map((t) => t.slug));
  for (let n = 1; ; n++) { const slug = n === 1 ? base : `${base}-${n}`; if (!used.has(slug)) return slug; }
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const v = values(form, ["kind", "name", "orgName", "location", "email"]);
  const parsed = signUpSchema.safeParse({ ...v, password: form.get("password") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values: v };
  const { kind, name, orgName, location, email, password } = parsed.data;
  if (!acceptedCurrent(form)) return { errors: { accept_terms: "Tick the box to accept the Terms of use and Privacy policy." }, values: v };
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (existing) return { errors: { email: "There is already an account with this email. Sign in instead." }, values: v };

  const passwordHash = await hashPassword(password);
  const displayName = kind === "individual" ? name : orgName;
  const slug = await uniqueSlug(displayName);
  const userId = await db.transaction(async (tx) => {
    const [user] = await tx.insert(schema.users).values({ email, name, passwordHash }).returning({ id: schema.users.id });
    const [org] = await tx.insert(schema.organizations).values({ slug, kind, name: displayName, location }).returning({ id: schema.organizations.id });
    await tx.insert(schema.memberships).values({ orgId: org.id, userId: user.id, role: "owner" });
    await tx.execute(acceptTermsSql(user.id, "sign_up"));
    return user.id;
  });
  await createSession(userId);
  await sendVerification({ id: userId, email, name }).catch((e) => console.error("[signup] verification email", e instanceof Error ? e.message : e));
  if (form.get("intent") === "quote" && canPost(kind, "print_job")) redirect("/workspace/requests/new?kind=job");
  redirect("/workspace?welcome=1");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const [user] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  // The same message whether the email or the password is wrong.
  if (!user || !(await verifyPassword(password, user.passwordHash))) return { error: "That email and password do not match an account.", values: { email } };
  await createSession(user.id);
  if (user.mustChangePassword) redirect("/set-password");
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/workspace");
}

export async function signOut() {
  await deleteSession();
  redirect("/");
}


// ---- Email verification and password reset ------------------------------------------------------------------------
export async function verifyEmail(form: FormData) {
  const userId = await consumeToken(String(form.get("token") ?? ""), "verify_email");
  if (!userId) redirect("/verify-email?invalid=1");
  await db.update(schema.users).set({ emailVerifiedAt: new Date() }).where(eq(schema.users.id, userId));
  revalidatePath("/", "layout");
  redirect("/verify-email?done=1");
}

export async function resendVerification(): Promise<FormState> {
  const s = await requireSession();
  if (s.user.emailVerifiedAt) return { error: "Your email address is already confirmed." };
  if (await recentlySent(s.user.id, "verify_email")) return { error: "We sent a link less than a minute ago. Check your inbox and spam folder." };
  try { await sendVerification(s.user); } catch { return { error: "We couldn't send the email just now. Try again shortly." }; }
  return { values: { sent: "1" } };
}

/** Always answers the same way, so it can't be used to find out which emails have accounts. */
export async function forgotPassword(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { errors: { email: "Enter a valid email address." }, values: { email } };
  const [user] = await db.select({ id: schema.users.id, email: schema.users.email, name: schema.users.name }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (user && !(await recentlySent(user.id, "reset_password"))) await sendPasswordReset(user).catch((e) => console.error("[reset]", e instanceof Error ? e.message : e));
  return { values: { email, sent: "1" } };
}

const newPassword = z.string().min(10, "Use at least 10 characters.").max(200);

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const p = newPassword.safeParse(form.get("password"));
  if (!p.success) return { errors: { password: p.error.issues[0].message } };
  if (form.get("password") !== form.get("confirm")) return { errors: { confirm: "The passwords don't match." } };
  const userId = await consumeToken(String(form.get("token") ?? ""), "reset_password");
  if (!userId) return { error: "This link has expired or was already used. Ask for a new one." };
  // A reset proves control of the inbox, so it also confirms the address. Every existing session ends.
  await db.update(schema.users).set({ passwordHash: await hashPassword(p.data), mustChangePassword: false, emailVerifiedAt: sql`coalesce(${schema.users.emailVerifiedAt}, now())` }).where(eq(schema.users.id, userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  await createSession(userId);
  redirect("/workspace?reset=1");
}

// ---- Account settings ---------------------------------------------------------------------------------------------
export async function updateAccount(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSession();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 120) return { errors: { name: "Enter your name." }, values: { name } };
  await db.update(schema.users).set({ name, emailNotifications: form.get("notifications") === "on" }).where(eq(schema.users.id, s.user.id));
  revalidatePath("/workspace", "layout");
  return { values: { name, saved: "1" } };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSignedIn();
  const [u] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, s.user.id)).limit(1);
  if (!u || !(await verifyPassword(String(form.get("current") ?? ""), u.hash))) return { errors: { current: "That isn't your current password." } };
  const p = newPassword.safeParse(form.get("password"));
  if (!p.success) return { errors: { password: p.error.issues[0].message } };
  if (await verifyPassword(p.data, u.hash)) return { errors: { password: "Choose a password different from the current one." } };
  await db.update(schema.users).set({ passwordHash: await hashPassword(p.data), mustChangePassword: false }).where(eq(schema.users.id, s.user.id));
  // Sign out every device, then start a fresh session here.
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, s.user.id));
  await createSession(s.user.id);
  if (s.user.mustChangePassword) redirect(s.user.isAdmin ? "/admin?password=1" : "/workspace");
  return { values: { saved: "1" } };
}

/** Accept the current Terms of use and Privacy policy (asked of people who haven't accepted this version yet). */
export async function acceptTerms(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireSignedIn();
  if (!acceptedCurrent(form)) return { errors: { accept_terms: "Tick the box to accept, or sign out." } };
  if (s.user.termsVersion !== TERMS_VERSION) await db.execute(acceptTermsSql(s.user.id, "prompt"));
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/workspace");
}
