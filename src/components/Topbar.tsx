"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Menu, Search } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { initials } from "@/lib/format";

export function Topbar({ account, menu = false, search = true }: { account: { name: string } | null; menu?: boolean; search?: boolean }) {
  return (
    <header className="topbar">
      {menu ? <label htmlFor="nav-toggle" className="icon-btn mobile-menu" aria-label="Open navigation"><Menu /></label> : null}
      <Link className="brand" href="/"><LogoMark className="brand-logo" size={36} />Printopia</Link>
      {search ? <SearchBox /> : <div className="grow" />}
      <div className="header-end">
        {account ? (
          <>
            <Link className="icon-btn" aria-label="Saved items" title="Saved items" href="/saved"><Bookmark size={20} /></Link>
            <Link className="profile-button" aria-label={`Workspace: ${account.name}`} href="/workspace"><span className="avatar">{initials(account.name)}</span></Link>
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

function SearchBox() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  // Discover has no list of its own: searching from it goes to the directory.
  const target = path === "/" || path.startsWith("/workspace") || path.startsWith("/sign") ? "/companies" : path;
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
