"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, BriefcaseBusiness, Compass, FileText, Home, LayoutDashboard, MessageSquare, Package, Repeat2, Users } from "lucide-react";

const icons = { compass: Compass, home: Home, users: Users, jobs: BriefcaseBusiness, tenders: FileText, package: Package, trade: Repeat2, workspace: LayoutDashboard, messages: MessageSquare, saved: Bookmark };
export type NavItem = { href: string; label: string; icon: keyof typeof icons };

export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  const current = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
  return (
    <nav>
      {items.map((n) => {
        const Icon = icons[n.icon];
        return <Link key={n.href} href={n.href} className={`nav-item ${current(n.href) ? "selected" : ""}`} aria-current={current(n.href) ? "page" : undefined}><Icon size={19} />{n.label}</Link>;
      })}
    </nav>
  );
}
