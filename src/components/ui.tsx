import type { ReactNode } from "react";
import { initials } from "@/lib/format";
import type { OrgKind } from "@/lib/accounts";

export function Avatar({ name, kind }: { name: string; kind?: OrgKind }) {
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
