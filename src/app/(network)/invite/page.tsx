import Link from "next/link";
import type { Metadata } from "next";
import { AcceptInviteForm } from "@/components/forms/TeamForms";
import { getSession } from "@/lib/auth";
import { invitationByToken } from "@/lib/team";

export const metadata: Metadata = { title: "Join a team | Printopia", robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const [row, s] = await Promise.all([invitationByToken(token), getSession()]);
  if (!row) return <div className="card padded auth-card"><h1>This invitation has expired</h1><p>Invitations work for seven days and only once. Ask the person who invited you to send a new one.</p></div>;
  if (s) return <div className="card padded auth-card"><h1>You’re signed in as {s.user.email}</h1><p>This invitation is for {row.invite.email}. Each login belongs to one organization, so sign out first and open the link again.</p><p><Link href="/workspace">Back to your workspace</Link></p></div>;
  return <AcceptInviteForm token={token} email={row.invite.email} orgName={row.orgName} />;
}
