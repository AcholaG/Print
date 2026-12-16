"use server";
import { redirect } from "next/navigation";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { regions } from "@/lib/accounts";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSession, deleteSession } from "@/lib/auth/session";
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
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (existing) return { errors: { email: "There is already an account with this email. Sign in instead." }, values: v };

  const passwordHash = await hashPassword(password);
  const displayName = kind === "individual" ? name : orgName;
  const slug = await uniqueSlug(displayName);
  const userId = await db.transaction(async (tx) => {
    const [user] = await tx.insert(schema.users).values({ email, name, passwordHash }).returning({ id: schema.users.id });
    const [org] = await tx.insert(schema.organizations).values({ slug, kind, name: displayName, location }).returning({ id: schema.organizations.id });
    await tx.insert(schema.memberships).values({ orgId: org.id, userId: user.id, role: "owner" });
    return user.id;
  });
  await createSession(userId);
  redirect("/workspace?welcome=1");
}

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const [user] = await db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  // The same message whether the email or the password is wrong.
  if (!user || !(await verifyPassword(password, user.passwordHash))) return { error: "That email and password do not match an account.", values: { email } };
  await createSession(user.id);
  const next = String(form.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/workspace");
}

export async function signOut() {
  await deleteSession();
  redirect("/");
}

