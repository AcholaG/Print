import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowUpRight, BriefcaseBusiness, ChevronRight, Settings2 } from "lucide-react";
import { Topbar } from "@/components/Topbar";
import { Avatar } from "@/components/ui";
import { NavLinks, type NavItem } from "./NavLinks";
import { FollowButton } from "./Buttons";
import { ACCOUNT, OPPORTUNITY } from "@/lib/accounts";
import { getSession } from "@/lib/auth";
import { listOpen } from "@/lib/data/opportunities";
import { suggestedOrgs } from "@/lib/data/orgs";

const nav: NavItem[] = [
  { href: "/", label: "Discover", icon: "compass" },
  { href: "/feed", label: "Industry feed", icon: "home" },
  { href: "/companies", label: "Company directory", icon: "users" },
  { href: "/jobs", label: "Print jobs", icon: "jobs" },
  { href: "/tenders", label: "Tenders", icon: "tenders" },
  { href: "/suppliers", label: "Supplier marketplace", icon: "package" },
  { href: "/trade", label: "Trade printing", icon: "trade" },
];
const personal: NavItem[] = [
  { href: "/workspace", label: "My workspace", icon: "workspace" },
  { href: "/messages", label: "Messages", icon: "messages" },
  { href: "/saved", label: "Saved", icon: "saved" },
];

export async function Shell({ children }: { children: ReactNode }) {
  const s = await getSession();
  return (
    <>
      <input type="checkbox" id="nav-toggle" className="nav-check" />
      <Suspense fallback={<header className="topbar" />}><Topbar account={s ? { name: s.org.name } : null} menu /></Suspense>
      <div className="shell">
        <aside className="sidebar">
          {s ? (
            <div className="mini-profile">
              <Avatar name={s.org.name} kind={s.org.kind} />
              <div className="grow"><b>{s.org.name}</b><span className="muted small">{ACCOUNT[s.org.kind].label}</span></div>
              <Link className="icon-btn" aria-label="Edit profile" href="/workspace/profile"><Settings2 size={17} /></Link>
            </div>
          ) : (
            <div className="side-note"><b>Join the network</b><p>Printing businesses, suppliers and clients across East Africa.</p><Link className="primary" href="/sign-up">Create an account</Link></div>
          )}
          <div className="nav-label">NETWORK</div>
          <NavLinks items={s ? [...nav, ...personal] : nav} />
          <div className="side-note"><b>East Africa, connected.</b><p>Printing, packaging, suppliers and procurement in one professional network.</p><span>Development preview</span></div>
        </aside>
        <main className="main">{children}</main>
        <RightRail viewerOrgId={s?.org.id ?? null} signedIn={!!s} />
      </div>
    </>
  );
}

async function RightRail({ viewerOrgId, signedIn }: { viewerOrgId: string | null; signedIn: boolean }) {
  const [open, suggested] = await Promise.all([listOpen({ limit: 3 }), suggestedOrgs(viewerOrgId)]);
  return (
    <aside className="rightbar">
      <section className="card side-card">
        <div className="split"><h3>New opportunities</h3><BriefcaseBusiness size={18} /></div>
        {open.length ? open.map(({ op }) => (
          <Link className="side-link" key={op.id} href={`/opportunities/${op.id}`}><b>{op.title}</b><span>{OPPORTUNITY[op.kind].label} · {op.location}</span><ChevronRight size={15} /></Link>
        )) : <p className="muted small">No open opportunities yet.</p>}
        <Link className="text-btn" href="/jobs">Browse print jobs <ArrowUpRight size={15} /></Link>
      </section>
      {suggested.length ? (
        <section className="card side-card">
          <h3>Discover companies</h3>
          {suggested.map(({ org }) => (
            <div className="suggestion" key={org.id}>
              <Link className="suggestion-main" href={`/companies/${org.slug}`}><Avatar name={org.name} kind={org.kind} /><span><b>{org.name}</b><small>{ACCOUNT[org.kind].short} · {org.location.split(",")[0]}</small></span></Link>
              {signedIn ? <FollowButton orgId={org.id} following={false} compact back="/" /> : null}
            </div>
          ))}
          <Link className="text-btn" href="/companies">Explore directory <ArrowUpRight size={15} /></Link>
        </section>
      ) : null}
      <div className="right-footer">Print · Industry network<br />Development preview</div>
    </aside>
  );
}
