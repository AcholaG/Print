"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bookmark, ChevronDown, Menu, Search } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import type { OrgKind } from "@/lib/accounts";
import { initials } from "@/lib/format";

type NavLink = { href: string; label: string };
export type TopLink = NavLink | { label: string; children: NavLink[] };

type HeaderAccount = { name: string; slug: string; kind: OrgKind };

function accountLink(account: HeaderAccount): NavLink {
  switch (account.kind) {
    case "printer": return { label: "Workspace", href: "/workspace" };
    case "supplier": return { label: "Store", href: `/companies/${account.slug}#store` };
    case "corporate":
    case "individual": return { label: "Profile", href: "/workspace/profile" };
  }
}

export function Topbar({ account, menu = false, search = true, links }: { account: HeaderAccount | null; menu?: boolean; search?: boolean; links?: TopLink[] }) {
  const destination = account ? accountLink(account) : null;
  return (
    <header className={`topbar${links ? " with-links" : ""}`}>
      {menu ? <label htmlFor="nav-toggle" className="icon-btn mobile-menu" aria-label="Open navigation"><Menu /></label> : null}
      <Link className="brand" href="/"><LogoMark className="brand-logo" size={36} />Printopia</Link>
      {links ? <TopLinks links={links} /> : null}
      {search ? <SearchBox /> : <div className="grow" />}
      <div className="header-end">
        {account && destination ? (
          <>
            <Link className="icon-btn" aria-label="Saved items" title="Saved items" href="/saved"><Bookmark size={20} /></Link>
            <Link className="profile-button" href={destination.href} title={account.name}>
              <span className="avatar" aria-hidden="true">{initials(account.name)}</span>
              {destination.label}
            </Link>
          </>
        ) : (
          <>
            <Link className="text-link" href="/sign-in">Sign in</Link>
            <Link className="primary" href="/sign-up">Join</Link>
          </>
        )}
      </div>
    </header>
  );
}

/** Horizontal navigation for full-width public pages. */
export function TopLinks({ links }: { links: TopLink[] }) {
  const path = usePathname();
  return (
    <nav className="toplinks" aria-label="Main">
      {links.map((l) => {
        if ("children" in l) {
          return (
            <details className="toplinks-group" name="marketplace-navigation" key={l.label}>
              <summary>{l.label} <ChevronDown size={14} /></summary>
              <div>{l.children.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}</div>
            </details>
          );
        }
        const target = l.href.split("?")[0];
        const on = !target.includes("#") && (path === target || (target !== "/" && path.startsWith(`${target}/`)));
        return <Link key={l.href} href={l.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined}>{l.label}</Link>;
      })}
    </nav>
  );
}

function SearchBox() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  // Pages without a list of their own search everything (/search); list pages filter themselves.
  const target = path === "/" || path.startsWith("/workspace") || path.startsWith("/sign") ? "/search" : path;
  return (
    <form className="global-search" role="search" onSubmit={(e) => {
      e.preventDefault();
      const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
      const next = new URLSearchParams(target === path ? params.toString() : "");
      if (q) next.set("q", q); else next.delete("q");
      router.push(next.size ? `${target}?${next}` : target);
    }}>
      <Search size={19} />
      <input name="q" aria-label="Search" placeholder="Search companies, jobs, tenders…" defaultValue={params.get("q") ?? ""} key={path} />
    </form>
  );
}
