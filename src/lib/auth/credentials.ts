import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { regions, type OrgKind } from "@/lib/accounts";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { slugify } from "@/lib/format";
import { acceptTermsSql } from "@/lib/terms";

// Sign-in and sign-up shared by the website (server actions) and the app (/api/v1/auth).

/** More than this many failed sign-ins for one email in the window, and sign-in waits. */
const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;

export type SignInResult =
  | { ok: true; user: typeof schema.users.$inferSelect }
  | { ok: false; reason: "invalid" | "throttled"; message: string };

export async function checkCredentials(emailInput: string, password: string): Promise<SignInResult> {
  const email = emailInput.trim().toLowerCase().slice(0, 200);
  const since = new Date(Date.now() - WINDOW_MS);
  const [[failures], [user]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(schema.signInFailures).where(and(eq(schema.signInFailures.email, email), gt(schema.signInFailures.createdAt, since))),
    db.select().from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1),
  ]);
  if (failures.n >= MAX_FAILURES) return { ok: false, reason: "throttled", message: "Too many attempts. Wait 15 minutes, or reset your password." };
  // The same message whether the email or the password is wrong.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await db.insert(schema.signInFailures).values({ email });
    return { ok: false, reason: "invalid", message: "That email and password do not match an account." };
  }
  return { ok: true, user };
}

export const signUpSchema = z.object({
  kind: z.enum(["printer", "supplier", "corporate", "individual"], { message: "Choose your account type." }),
  name: z.string().trim().min(2, "Enter your name.").max(120),
  orgName: z.string().trim().max(120).default(""),
  location: z.enum(regions as [string, ...string[]], { message: "Choose a location." }),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  password: z.string().min(10, "Use at least 10 characters.").max(200),
}).refine((v) => v.kind === "individual" || v.orgName.length >= 2, { path: ["orgName"], message: "Enter the business or organization name." });
export type SignUpInput = z.infer<typeof signUpSchema>;

async function uniqueSlug(name: string) {
  const base = slugify(name);
  const taken = await db.select({ slug: schema.organizations.slug }).from(schema.organizations)
    .where(sql`${schema.organizations.slug} = ${base} or ${schema.organizations.slug} like ${`${base}-%`}`);
  const used = new Set(taken.map((t) => t.slug));
  for (let n = 1; ; n++) { const slug = n === 1 ? base : `${base}-${n}`; if (!used.has(slug)) return slug; }
}

/** Create the user, their organization (owner) and record acceptance of the current terms. Null if the email is taken. */
export async function createAccount(input: SignUpInput, via: "sign_up" | "app_sign_up" = "sign_up") {
  const { kind, name, orgName, location, email, password } = input;
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (existing) return null;
  const passwordHash = await hashPassword(password);
  const displayName = kind === "individual" ? name : orgName;
  const slug = await uniqueSlug(displayName);
  return db.transaction(async (tx) => {
    const [user] = await tx.insert(schema.users).values({ email, name, passwordHash }).returning({ id: schema.users.id });
    const [org] = await tx.insert(schema.organizations).values({ slug, kind: kind as OrgKind, name: displayName, location }).returning({ id: schema.organizations.id });
    await tx.insert(schema.memberships).values({ orgId: org.id, userId: user.id, role: "owner" });
    await tx.execute(acceptTermsSql(user.id, via));
    return user.id;
  });
}
