import type { Metadata } from "next";
import { LogoMark } from "@/components/Logo";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Topbar } from "@/components/Topbar";
import { requireAdmin } from "@/lib/auth";
import { WsLinks, type WsItem } from "@/components/workspace/WsLinks";
import "../workspace/workspace.css";

export const metadata: Metadata = { title: "Admin | Printopia", robots: { index: false } };

const NAV: WsItem[] = [
  { href: "/admin", label: "Overview", icon: "home", exact: true },
  { href: "/admin/verification", label: "Verification", icon: "shield" },
  { href: "/admin/reports", label: "Reports", icon: "report" },
  { href: "/admin/organizations", label: "Organizations", icon: "building" },
  { href: "/admin/plans", label: "Plans and payments", icon: "receipt" },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const s = await requireAdmin();
  return (
    <>
      <Suspense fallback={<header className="topbar" />}><Topbar account={{ name: s.org.name, slug: s.org.slug, kind: s.org.kind }} search={false} /></Suspense>
      <div className="ws-shell">
        <aside className="ws-side" aria-label="Printopia admin">
          <div className="ws-nav-brand"><LogoMark size={34} /><span><b>Printopia admin</b><small>{s.user.name}</small></span></div>
          <nav className="ws-side-nav"><div className="ws-side-group"><WsLinks items={NAV} /></div>
            <div className="ws-side-account"><Link href="/workspace">Back to your workspace</Link></div></nav>
        </aside>
        <main className="ws-main">{children}</main>
      </div>
    </>
  );
}
