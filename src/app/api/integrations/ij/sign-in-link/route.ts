import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { hashPassword } from "@/lib/auth/password";
import { newToken } from "@/lib/auth/token";
import { appUrl } from "@/lib/email";
import { bad, manufacturerSchema, readSigned, upsertManufacturer } from "@/lib/integrations/ij";
import { makeLink } from "@/lib/integrations/sso";

export const dynamic = "force-dynamic";

const schemaIn = z.object({
  manufacturer: manufacturerSchema,
  user: z.object({ email: z.string().trim().toLowerCase().email().max(200), name: z.string().trim().min(2).max(120) }),
});

/**
 * A one-time link that signs an IJ user into their manufacturer's Printopia portal. IJ has already confirmed the user's
 * email and their place in the company. The Printopia login is created on first use (with a random password; the user can
 * set one with "Forgot your password?"). Each login belongs to one organization, so an address already used by a
 * different Printopia account is refused.
 */
export async function POST(req: Request) {
  const r = await readSigned(req);
  if (r instanceof NextResponse) return r;
  const p = schemaIn.safeParse(r.json);
  if (!p.success) return bad(p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const org = await upsertManufacturer(p.data.manufacturer);
  if (org.suspendedAt) return bad("manufacturer account is suspended", 409);
  const { email, name } = p.data.user;
  let [user] = await db.select({ id: schema.users.id, orgId: schema.memberships.orgId }).from(schema.users)
    .leftJoin(schema.memberships, eq(schema.memberships.userId, schema.users.id)).where(sql`lower(${schema.users.email}) = ${email}`).limit(1);
  if (user && user.orgId && user.orgId !== org.id) return bad("this email belongs to another Printopia account", 409);
  if (!user) {
    const passwordHash = await hashPassword(newToken());
    const [owners] = (await db.execute(sql`select count(*)::int as n from memberships where org_id = ${org.id}`)).rows as { n: number }[];
    const res = await db.execute(sql`
      with u as (insert into users (email, name, password_hash, email_verified_at) values (${email}, ${name}, ${passwordHash}, now()) on conflict do nothing returning id)
      insert into memberships (org_id, user_id, role) select ${org.id}, id, ${owners.n === 0 ? "owner" : "member"} from u returning user_id`);
    const id = (res.rows[0] as { user_id: string } | undefined)?.user_id;
    if (!id) return bad("could not create the login; try again", 409);
    user = { id, orgId: org.id };
  } else if (!user.orgId) {
    await db.insert(schema.memberships).values({ orgId: org.id, userId: user.id, role: "member" }).onConflictDoNothing();
  }
  await db.update(schema.users).set({ emailVerifiedAt: sql`coalesce(${schema.users.emailVerifiedAt}, now())` }).where(and(eq(schema.users.id, user.id)));
  const link = makeLink(user.id, org.id);
  return NextResponse.json({ url: appUrl(`/integrations/ij/enter?${link.query}`), expires_at: link.expiresAt.toISOString(), org_slug: org.slug });
}
