"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { regions } from "@/lib/accounts";

/** Tabs and location kept in the address, so lists can be shared and the back button works. */
export function Filters({ tabs, location = true, categories }: { tabs?: { value: string; label: string }[]; location?: boolean; categories?: { label: string; options: { slug: string; label: string }[] }[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value); else next.delete(key);
    router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
  };
  const tab = params.get("tab") ?? "";
  return (
    <div className="filters">
      {tabs ? <div className="tabs">{tabs.map((t) => <button key={t.value} aria-pressed={tab === t.value} className={tab === t.value ? "current" : ""} onClick={() => set("tab", t.value)}>{t.label}</button>)}</div> : null}
      {params.get("q") ? <button className="tag" onClick={() => set("q", "")}>“{params.get("q")}” ✕</button> : null}
      {categories ? (
        <select aria-label="Filter category" value={params.get("cat") ?? ""} onChange={(e) => set("cat", e.target.value)}>
          <option value="">All categories</option>
          {categories.map((g) => <optgroup key={g.label} label={g.label}>{g.options.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}</optgroup>)}
        </select>
      ) : null}
      {location ? (
        <select aria-label="Filter location" value={params.get("in") ?? ""} onChange={(e) => set("in", e.target.value)}>
          <option value="">All locations</option>{regions.map((r) => <option key={r}>{r}</option>)}
        </select>
      ) : null}
    </div>
  );
}
