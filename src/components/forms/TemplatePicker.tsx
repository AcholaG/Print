"use client";
import Link from "next/link";
import { useState } from "react";

type Item = { id: string; name: string; description: string; category: string; per: string; used: boolean };

/** All service types, grouped by category, with a search box. */
export function TemplatePicker({ items, categories }: { items: Item[]; categories: { slug: string; label: string }[] }) {
  const [q, setQ] = useState("");
  const t = q.trim().toLowerCase();
  const shown = t ? items.filter((i) => `${i.name} ${i.description}`.toLowerCase().includes(t)) : items;
  return (
    <div className="template-picker">
      <input type="search" placeholder="Search service types: flyers, banners, mugs, books…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search service types" />
      {categories.map((c) => {
        const list = shown.filter((i) => i.category === c.slug);
        return list.length ? (
          <section key={c.slug}>
            <h3>{c.label}</h3>
            <div className="template-picks">{list.map((i) => (
              <Link key={i.id} className="ws-panel template-pick" href={`/workspace/services/new?template=${i.id}`}>
                <b>{i.name}</b><span className="muted small">{i.description}</span><span className="small">Priced {i.per}{i.used ? " · you already offer one" : ""}</span>
              </Link>
            ))}</div>
          </section>
        ) : null;
      })}
      {!shown.length ? <p className="muted">No service type matches. Tell Printopia what you’d like to sell and we’ll add it.</p> : null}
    </div>
  );
}
