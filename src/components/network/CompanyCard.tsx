"use client";
import Link from "next/link";
import { Layers } from "lucide-react";
import { Avatar } from "@/components/ui";
import type { Company } from "@/lib/model";
import { toggle, useDemo } from "@/lib/store";

export function CompanyCard({ company: c }: { company: Company }) {
  const data = useDemo();
  const following = data.following.includes(c.id);
  return (
    <article className="card company">
      <div className="cover"><Layers size={54} /></div>
      <div className="company-body">
        <Avatar name={c.name} role={c.role} />
        <h3>{c.name}</h3>
        <p className="muted">{c.role} · {c.location}</p>
        <p>{c.description}</p>
        <div className="chips">{c.services.map((s) => <span className="tag" key={s}>{s}</span>)}</div>
        <div className="actions">
          <Link className="primary" href={`/companies/${c.id}`}>View profile</Link>
          <button className="secondary" aria-pressed={following} onClick={() => toggle("following", c.id)}>{following ? "Following" : "+ Follow"}</button>
        </div>
      </div>
    </article>
  );
}
