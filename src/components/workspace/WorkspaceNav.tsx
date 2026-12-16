"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { ME } from "@/lib/model";
import { resetDemo, useDemo } from "@/lib/store";

// The workspace sidebar, from the Industrial Journal portal template: a brand header, a Create menu, then every
// area grouped with icons and counts of what needs attention. On phones it folds behind a Menu button (a checkbox
// toggle, so it works without JavaScript).
type NavItem = { href: string; label: string; icon: string; count?: number; exact?: boolean };
type NavGroup = { label: string; items: NavItem[] };

export function WorkspaceNav() {
  const data = useDemo();
  const path = usePathname();
  const mine = new Set(data.opportunities.filter((o) => o.ownerId === ME && o.status === "Open").map((o) => o.id));
  const toDecide = data.bids.filter((b) => mine.has(b.opportunityId) && b.status === "Submitted").length;
  const groups: NavGroup[] = [
    { label: "Home", items: [{ href: "/workspace", label: "Overview", icon: "home", exact: true }] },
    { label: "Buy", items: [
      { href: "/workspace/requests", label: "Requests and tenders", icon: "rfq", count: toDecide },
      { href: "/suppliers", label: "Supplier marketplace", icon: "cart" },
    ] },
    { label: "Sell", items: [
      { href: "/workspace/quotes", label: "Quotations sent", icon: "quote" },
      { href: "/jobs", label: "Find print jobs", icon: "spark" },
      { href: "/tenders", label: "Tenders", icon: "tender" },
      { href: "/trade", label: "Trade printing", icon: "layers" },
    ] },
    { label: "Your business", items: [
      { href: "/workspace/profile", label: "Business profile", icon: "building" },
      { href: "/workspace/listings", label: "Products and services", icon: "tag" },
      { href: "/messages", label: "Messages", icon: "message" },
      { href: "/saved", label: "Saved", icon: "star" },
    ] },
  ];
  const isCurrent = (i: NavItem) => (i.exact ? path === i.href : path.startsWith(i.href));
  const all = groups.flatMap((g) => g.items);
  const here = all.find(isCurrent);
  const total = all.reduce((s, i) => s + (i.count ?? 0), 0);
  const create = [
    { href: "/workspace/posts/new", label: "Post", icon: "news" },
    { href: "/workspace/requests/new?kind=job", label: "Print job request", icon: "print" },
    { href: "/workspace/requests/new?kind=tender", label: "Private tender", icon: "tender" },
    { href: "/workspace/requests/new?kind=supply", label: "Supply request", icon: "cart" },
    { href: "/workspace/requests/new?kind=trade", label: "Trade printing request", icon: "layers" },
    { href: "/workspace/listings/new", label: "Product or service", icon: "tag" },
  ];
  return (
    <aside className="ws-side" aria-label="Print workspace">
      <div className="ws-nav-brand">
        <span className="ws-nav-mark" aria-hidden="true">P</span>
        <span><b>Workspace</b><small>{data.company.name}</small></span>
        <span className="ws-nav-plan">Preview</span>
      </div>
      <input type="checkbox" id="ws-menu" className="ws-menu-check" />
      <label htmlFor="ws-menu" className="ws-menu-btn">
        <span><span className="label">Workspace</span> <b>{here?.label ?? "Menu"}</b></span>
        <span className="ws-menu-word">{total ? <i className="ws-count">{total}</i> : null} Menu</span>
      </label>
      <nav className="ws-side-nav">
        <details className="ws-create">
          <summary><Icon name="plus" /> Create</summary>
          <ul>{create.map((c) => <li key={c.href}><Link href={c.href}><Icon name={c.icon} /> {c.label}</Link></li>)}</ul>
        </details>
        {groups.map((g) => (
          <div key={g.label} className="ws-side-group">
            <span className="label">{g.label}</span>
            <ul>{g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} aria-current={isCurrent(i) ? "page" : undefined}>
                  <Icon name={i.icon} /><span>{i.label}</span>
                  {i.count ? <i className="ws-count" aria-label={`${i.count} need attention`}>{i.count > 99 ? "99+" : i.count}</i> : null}
                </Link>
              </li>
            ))}</ul>
          </div>
        ))}
        <div className="ws-side-account">
          <Link href="/"><Icon name="users" /> Back to the network</Link>
          <button type="button" className="ws-signout" onClick={() => { if (confirm("Clear everything you added in this preview?")) resetDemo(); }}><Icon name="logout" /> Reset preview data</button>
        </div>
      </nav>
    </aside>
  );
}
