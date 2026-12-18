import Link from "next/link";
import { sql } from "drizzle-orm";
import { Icon } from "./Icon";
import { LogoMark } from "@/components/Logo";
import { WsLinks, type WsItem } from "./WsLinks";
import { signOut } from "@/app/actions/auth";
import { db } from "@/db";
import { ACCOUNT, CAN_POST, OPPORTUNITY, hasListings, canPublish } from "@/lib/accounts";
import type { Session } from "@/lib/auth";

// The workspace sidebar, from the Industrial Journal portal template: brand header, Create menu, grouped areas
// with counts of what needs attention. Each account type gets its own portal: clients get a reduced one.
export async function WorkspaceNav({ s }: { s: Session }) {
  const kind = s.org.kind;
  const [{ toDecide }] = (await db.execute<{ toDecide: number }>(sql`select count(*)::int as "toDecide" from bids b join opportunities o on o.id = b.opportunity_id where o.org_id = ${s.org.id} and o.status in ('open','closed') and b.status = 'submitted'`)).rows;
  const requests: WsItem = { href: "/workspace/requests", label: kind === "individual" ? "My print jobs" : kind === "corporate" ? "Tenders and requests" : "My requests", icon: "rfq", count: toDecide };
  const groups: { label: string; items: WsItem[] }[] = [{ label: "Home", items: [{ href: "/workspace", label: "Overview", icon: "home", exact: true }] }];
  if (kind === "printer") {
    groups.push({ label: "Sell", items: [{ href: "/workspace/orders", label: "Orders", icon: "receipt" }, { href: "/workspace/services", label: "Services and prices", icon: "print" }, { href: "/workspace/delivery", label: "Delivery", icon: "truck" }, { href: "/workspace/payouts", label: "Payouts", icon: "trend" }] });
    groups.push({ label: "Win work", items: [{ href: "/jobs", label: "Print jobs", icon: "spark" }, { href: "/tenders", label: "Tenders", icon: "tender" }, { href: "/trade", label: "Trade printing", icon: "layers" }, { href: "/workspace/quotes", label: "Quotations and bids", icon: "quote" }] });
    groups.push({ label: "Buy", items: [requests, { href: "/workspace/print-on-demand", label: "Print on Demand", icon: "book" }, { href: "/suppliers", label: "Supplier marketplace", icon: "cart" }] });
  } else if (kind === "supplier") {
    groups.push({ label: "Sell", items: [{ href: "/workspace/orders", label: "Orders", icon: "receipt" }, { href: "/workspace/listings", label: "Store", icon: "tag" }, { href: "/workspace/delivery", label: "Delivery", icon: "truck" }, { href: "/workspace/payouts", label: "Payouts", icon: "trend" }, { href: "/suppliers?tab=requests", label: "Supply requests", icon: "spark" }, { href: "/workspace/quotes", label: "Quotations sent", icon: "quote" }] });
  } else if (kind === "corporate") {
    groups.push({ label: "Procurement", items: [requests, { href: "/workspace/orders", label: "Orders", icon: "receipt" }, { href: "/workspace/print-on-demand", label: "Print on Demand", icon: "book" }, { href: "/workspace/shortlist", label: "Shortlist", icon: "clients" }, { href: "/companies?tab=printer", label: "Find printers", icon: "building" }] });
  } else {
    groups.push({ label: "Printing", items: [requests, { href: "/workspace/orders", label: "Orders", icon: "receipt" }, { href: "/workspace/print-on-demand", label: "Print on Demand", icon: "book" }, { href: "/companies?tab=printer", label: "Find printers", icon: "building" }] });
  }
  groups.push({ label: kind === "individual" ? "You" : "Your organization", items: [
    { href: "/workspace/profile", label: kind === "individual" ? "Your profile" : "Profile", icon: "badge" },
    ...(kind === "printer" ? [{ href: "/workspace/listings", label: "Products and services", icon: "tag" }] : []),
    { href: "/messages", label: "Messages", icon: "message" },
    { href: "/saved", label: "Saved", icon: "star" },
    ...(kind !== "individual" ? [{ href: "/workspace/team", label: "Team", icon: "users" }] : []),
    ...(kind !== "individual" ? [{ href: "/workspace/verification", label: "Verification", icon: "shield" }] : []),
    ...(kind === "printer" || kind === "supplier" ? [{ href: "/workspace/stats", label: "Statistics", icon: "chart" }, { href: "/workspace/plan", label: "Plan", icon: "spark" }] : []),
    { href: "/workspace/account", label: "Account", icon: "key" },
  ] });
  const create = [
    ...(canPublish(kind) ? [{ href: "/workspace/posts/new", label: "Feed post", icon: "news" }] : []),
    ...CAN_POST[kind].map((k) => ({ href: `/workspace/requests/new?kind=${OPPORTUNITY[k].param}`, label: OPPORTUNITY[k].label, icon: k === "tender" ? "tender" : k === "supply_request" ? "cart" : k === "trade_printing" ? "layers" : "print" })),
    ...(hasListings(kind) ? [{ href: "/workspace/listings/new", label: "Product or service", icon: "tag" }] : []),
  ];
  return (
    <aside className="ws-side" aria-label={ACCOUNT[kind].portal}>
      <div className="ws-nav-brand">
        <LogoMark size={34} />
        <span><b>{ACCOUNT[kind].portal}</b><small>{s.org.name}</small></span>
      </div>
      <input type="checkbox" id="ws-menu" className="ws-menu-check" />
      <label htmlFor="ws-menu" className="ws-menu-btn">
        <span><span className="label">{ACCOUNT[kind].portal}</span></span>
        <span className="ws-menu-word">{toDecide ? <i className="ws-count">{toDecide}</i> : null} Menu</span>
      </label>
      <nav className="ws-side-nav">
        {create.length ? (
          <details className="ws-create">
            <summary><Icon name="plus" /> Create</summary>
            <ul>{create.map((c) => <li key={c.href}><Link href={c.href}><Icon name={c.icon} /> {c.label}</Link></li>)}</ul>
          </details>
        ) : null}
        {groups.map((g) => <div key={g.label} className="ws-side-group"><span className="label">{g.label}</span><WsLinks items={g.items} /></div>)}
        <div className="ws-side-account">
          <Link href={`/companies/${s.org.slug}`}><Icon name="building" /> Public profile</Link>
          <Link href="/"><Icon name="users" /> Back to the network</Link>
          <form action={signOut}><button className="ws-signout" type="submit"><Icon name="logout" /> Sign out</button></form>
        </div>
      </nav>
    </aside>
  );
}
