"use client";
import Link from "next/link";
import { Suspense, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Bookmark, BriefcaseBusiness, Check, ChevronRight, FileText, Home, LayoutDashboard, MessageSquare, Package, Plus, Repeat2, Settings2, Users } from "lucide-react";
import { Topbar } from "@/components/Topbar";
import { Avatar } from "@/components/ui";
import { companies } from "@/lib/demo";
import { toggle, useDemo } from "@/lib/store";

const navigation = [
  { href: "/", label: "Industry feed", icon: Home },
  { href: "/companies", label: "Company directory", icon: Users },
  { href: "/jobs", label: "Print jobs", icon: BriefcaseBusiness },
  { href: "/tenders", label: "Tenders", icon: FileText },
  { href: "/suppliers", label: "Supplier marketplace", icon: Package },
  { href: "/trade", label: "Trade printing", icon: Repeat2 },
  { href: "/workspace", label: "My workspace", icon: LayoutDashboard },
  { href: "/messages", label: "Messages", icon: MessageSquare },
  { href: "/saved", label: "Saved", icon: Bookmark },
];

export function NetworkShell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const path = usePathname();
  const data = useDemo();
  const current = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <Suspense fallback={<header className="topbar" />}><Topbar onMenu={() => setMenu(!menu)} /></Suspense>
      <div className="shell">
        <aside className={`sidebar ${menu ? "mobile-open" : ""}`}>
          <div className="mini-profile">
            <Avatar name={data.company.name} role={data.company.role} />
            <div className="grow"><b>{data.company.name}</b><span className="muted small">{data.company.role} workspace</span></div>
            <Link className="icon-btn" aria-label="Edit profile" href="/workspace/profile" onClick={() => setMenu(false)}><Settings2 size={17} /></Link>
          </div>
          <div className="nav-label">NETWORK</div>
          <nav>
            {navigation.map((n) => (
              <Link key={n.href} href={n.href} className={`nav-item ${current(n.href) ? "selected" : ""}`} aria-current={current(n.href) ? "page" : undefined} onClick={() => setMenu(false)}>
                <n.icon size={19} />{n.label}
              </Link>
            ))}
          </nav>
          <div className="side-note"><b>East Africa, connected.</b><p>Printing, packaging, suppliers and procurement in one professional network.</p><span>Development preview · fictional sample data</span></div>
        </aside>
        <main className="main"><Suspense>{children}</Suspense></main>
        <RightRail />
      </div>
    </>
  );
}

function RightRail() {
  const data = useDemo();
  return (
    <aside className="rightbar">
      <section className="card side-card">
        <div className="split"><h3>New opportunities</h3><BriefcaseBusiness size={18} /></div>
        {data.opportunities.filter((o) => o.status === "Open").slice(0, 3).map((o) => (
          <Link className="side-link" key={o.id} href={`/opportunities/${o.id}`}><b>{o.title}</b><span>{o.kind} · {o.location}</span><ChevronRight size={15} /></Link>
        ))}
        <Link className="text-btn" href="/jobs">Browse print jobs <ArrowUpRight size={15} /></Link>
      </section>
      <section className="card side-card">
        <h3>Discover companies</h3>
        {companies.slice(0, 3).map((c) => (
          <div className="suggestion" key={c.id}>
            <Link className="suggestion-main" href={`/companies/${c.id}`}><Avatar name={c.name} role={c.role} /><span><b>{c.name}</b><small>{c.role} · {c.location.split(",")[0]}</small></span></Link>
            <button className="icon-btn" aria-label={data.following.includes(c.id) ? `Unfollow ${c.name}` : `Follow ${c.name}`} onClick={() => toggle("following", c.id)}>
              {data.following.includes(c.id) ? <Check size={17} /> : <Plus size={17} />}
            </button>
          </div>
        ))}
        <Link className="text-btn" href="/companies">Explore directory <ArrowUpRight size={15} /></Link>
      </section>
      <div className="right-footer">Print · Industry network<br />Prototype · No live transactions</div>
    </aside>
  );
}
