import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { PageHead } from "@/components/workspace/PageHead";
import { Notice } from "@/components/ui";

/** Counts from our own tables only. */
export default async function AdminOverview({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const sp = await searchParams;
  const [c] = (await db.execute(sql`select
    (select count(*) from verification_requests where status = 'pending')::int as verification,
    (select count(*) from reports where status = 'open')::int as reports,
    (select count(*) from organizations)::int as orgs,
    (select count(*) from organizations where suspended_at is not null)::int as suspended,
    (select count(*) from users)::int as users,
    (select count(*) from opportunities where status = 'open' and closes_on >= (now() at time zone 'Africa/Nairobi')::date)::int as open_ops,
    (select count(*) from payments where status = 'success')::int as payments,
    (select count(*) from integration_events where delivered_at is null)::int as events`)).rows as Record<string, number>[];
  const tiles = [
    { label: "Verification requests", value: c.verification, sub: "waiting for review", href: "/admin/verification", hot: c.verification > 0 },
    { label: "Reports", value: c.reports, sub: "open", href: "/admin/reports", hot: c.reports > 0 },
    { label: "Organizations", value: c.orgs, sub: `${c.suspended} suspended`, href: "/admin/organizations" },
    { label: "Logins", value: c.users, sub: "users", href: "/admin/organizations" },
    { label: "Open opportunities", value: c.open_ops, sub: "jobs, tenders and requests", href: "/jobs" },
    { label: "Plan payments", value: c.payments, sub: `confirmed · ${c.events} partner events queued`, href: "/admin/plans" },
  ];
  return (
    <>
      <PageHead title="Admin" intro="Moderation, verification and plans. Every figure is a count from Printopia’s own records." />
      {sp.password ? <Notice tone="ok">Your new password is saved. You’re signed in as a super admin.</Notice> : null}
      <ul className="ws-kpis">{tiles.map((k) => <li key={k.label} className={k.hot ? "hot" : ""}><Link href={k.href}><span className="ws-kpi-label">{k.label}</span><b>{k.value}</b><span className="ws-kpi-sub">{k.sub}</span></Link></li>)}</ul>
    </>
  );
}
