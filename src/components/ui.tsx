import type { ReactNode } from "react";
import { initials, plural } from "@/lib/format";
import type { OrgKind } from "@/lib/accounts";

export function Avatar({ name, kind, src }: { name: string; kind?: OrgKind; src?: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img className="avatar logo" src={src} alt="" width={44} height={44} />;
  const tone = kind === "supplier" ? "teal" : kind === "corporate" ? "purple" : kind === "individual" ? "grey" : "";
  return <span className={`avatar ${tone}`} aria-hidden="true">{initials(name)}</span>;
}
export function Empty({ children }: { children: ReactNode }) { return <div className="card empty">{children}</div>; }
export function PageIntro({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="page-intro">
      <div><span className="eyebrow">PRINT NETWORK / {eyebrow.toUpperCase()}</span><h1>{title}</h1>{subtitle ? <p>{subtitle}</p> : null}</div>
      {action}
    </div>
  );
}
export function Notice({ children, tone = "ok" }: { children: ReactNode; tone?: "ok" | "warn" }) {
  return <p className={`notice ${tone}`} role="status">{children}</p>;
}

/** "★ 4.8 · 12 ratings from 9 clients · 15 jobs completed", from our own records only. */
export function Reputation({ jobs, rating, ratings, raters, compact }: { jobs: number; rating: number | null; ratings: number; raters: number; compact?: boolean }) {
  const parts: ReactNode[] = [];
  if (ratings && rating != null) {
    parts.push(<span key="r" className="stars" title={`Average of ${plural(ratings, "rating")}`}>★ {rating.toFixed(1)}</span>);
    parts.push(compact ? <span key="n">({ratings})</span> : <span key="n">{plural(ratings, "rating")} from {plural(raters, "client")}</span>);
  } else parts.push(<span key="r">No ratings yet</span>);
  parts.push(<span key="j">{plural(jobs, "job")} completed</span>);
  return <p className="reputation muted small">{parts.map((p, i) => <span key={i}>{i ? " · " : null}{p}</span>)}</p>;
}
