"use client";
import { ALL_LOCATIONS, useFilters } from "@/lib/filters";
import { regions } from "@/lib/model";

export function Filters({ tabs, location = true }: { tabs?: string[]; location?: boolean }) {
  const { tab, region, set } = useFilters();
  return (
    <div className="filters">
      {tabs ? (
        <div className="tabs" role="tablist">
          {tabs.map((t) => <button role="tab" aria-selected={tab === t} className={tab === t ? "current" : ""} onClick={() => set("tab", t)} key={t}>{t}</button>)}
        </div>
      ) : null}
      {location ? (
        <select aria-label="Filter location" value={region} onChange={(e) => set("in", e.target.value)}>
          <option>{ALL_LOCATIONS}</option>
          {regions.map((r) => <option key={r}>{r}</option>)}
        </select>
      ) : null}
    </div>
  );
}
