import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Session } from "@/lib/auth";
import { hashToken, newToken } from "@/lib/auth/token";
import { appUrl, layout, sendEmail } from "@/lib/email";

/** Owners and admins manage the team, profile, verification and plan. Members post, quote and message. */
export const canManage = (s: Session) => s.role === "owner" || s.role === "admin";

export const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "Member" } as const;
export const INVITE_DAYS = 7;

export async function teamOf(orgId: string) {
  const [members, invites] = await Promise.all([
    db.select({ userId: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.memberships.role, since: schema.memberships.createdAt })
      .from(schema.memberships).innerJoin(schema.users, eq(schema.users.id, schema.memberships.userId))
      .where(eq(schema.memberships.orgId, orgId)).orderBy(schema.memberships.createdAt),
    db.select().from(schema.invitations)
      .where(and(eq(schema.invitations.orgId, orgId), isNull(schema.invitations.acceptedAt), gt(schema.invitations.expiresAt, new Date())))
      .orderBy(desc(schema.invitations.createdAt)),
  ]);
  return { members, invites };
}

export async function createInvitation(s: Session, email: string, role: "admin" | "member") {
  const token = newToken();
  // A fresh invitation replaces an open one for the same address.
  await db.delete(schema.invitations).where(and(eq(schema.invitations.orgId, s.org.id), sql`lower(${schema.invitations.email}) = ${email}`, isNull(schema.invitations.acceptedAt)));
  await db.insert(schema.invitations).values({ orgId: s.org.id, email, role, tokenHash: hashToken(token), invitedBy: s.user.id, expiresAt: new Date(Date.now() + INVITE_DAYS * 86400_000) });
  const { html, text } = layout({
    heading: `Join ${s.org.name}`,
    lines: [`${s.user.name} invited you to join ${s.org.name} as ${role === "admin" ? "an admin" : "a team member"}.`, `The invitation works for ${INVITE_DAYS} days.`],
    button: { label: "Accept the invitation", url: appUrl(`/invite?token=${token}`) },
    footer: "If you weren't expecting this, ignore this email.",
  });
  await sendEmail({ to: [email], subject: `${s.user.name} invited you to ${s.org.name}`, html, text });
}

/** An open invitation by token, with the organization's name. */
export async function invitationByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const [row] = await db.select({ invite: schema.invitations, orgName: schema.organizations.name })
    .from(schema.invitations).innerJoin(schema.organizations, eq(schema.organizations.id, schema.invitations.orgId))
    .where(and(eq(schema.invitations.tokenHash, hashToken(token)), isNull(schema.invitations.acceptedAt), gt(schema.invitations.expiresAt, new Date()))).limit(1);
  return row ?? null;
}
