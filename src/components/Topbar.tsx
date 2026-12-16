"use client";
import Link from "next/link";
import { Bookmark, Menu, Printer, Search } from "lucide-react";
import { Avatar } from "./ui";
import { useDemo } from "@/lib/store";
import { useFilters } from "@/lib/filters";

export function Topbar({ onMenu, search = true }: { onMenu?: () => void; search?: boolean }) {
  const data = useDemo();
  return (
    <header className="topbar">
      {onMenu ? <button className="icon-btn mobile-menu" aria-label="Open navigation" onClick={onMenu}><Menu /></button> : null}
      <Link className="brand" href="/"><span className="brand-mark"><Printer size={23} /></span>Print<span className="brand-dot">.</span></Link>
      {search ? <SearchBox /> : <div className="grow" />}
      <div className="header-end">
        <span className="preview-label">Layout preview</span>
        <Link className="icon-btn" aria-label="Saved items" title="Saved items" href="/saved"><Bookmark size={20} /></Link>
        <Link className="profile-button" aria-label="My workspace" href="/workspace"><Avatar name={data.company.name} /></Link>
      </div>
    </header>
  );
}

function SearchBox() {
  const { q, set } = useFilters();
  return (
    <div className="global-search">
      <Search size={19} />
      <input aria-label="Search this section" placeholder="Search this section…" defaultValue={q} onChange={(e) => set("q", e.target.value)} />
    </div>
  );
}
