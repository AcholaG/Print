import type { ReactNode } from "react";
import { initials, type Role } from "@/lib/model";

export function Avatar({ name, role }: { name: string; role?: Role }) {
  const tone = role === "Supplier" ? "teal" : role === "Institution" ? "purple" : "";
  return <span className={`avatar ${tone}`}>{initials(name)}</span>;
}
export function Empty({ children }: { children: ReactNode }) { return <div className="card empty">{children}</div>; }
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}
export function PageIntro({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: ReactNode }) {
  return (
    <div className="page-intro">
      <div><span className="eyebrow">PRINT NETWORK / {eyebrow.toUpperCase()}</span><h1>{title}</h1><p>{subtitle}</p></div>
      {action}
    </div>
  );
}
export function PreviewNote({ children }: { children: ReactNode }) { return <p className="muted small preview-note">{children}</p>; }
