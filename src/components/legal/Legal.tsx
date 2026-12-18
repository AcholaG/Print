import type { ReactNode } from "react";
import { legal, LEGAL_UPDATED } from "@/lib/legal";

/** A value that isn't set yet: shown as an obvious placeholder, never as made-up text. */
export function Tbc({ value, label }: { value: string | null; label: string }) {
  return value ? <>{value}</> : <span className="tbc" title="To be confirmed">[{label}: to be confirmed]</span>;
}

export function Entity() { return <Tbc value={legal().entity} label="company name" />; }
export function Address() { return <Tbc value={legal().address} label="address" />; }
export function ContactEmail() {
  const email = legal().email;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <Tbc value={null} label="contact email" />;
}

export function LegalPage({ eyebrow, title, intro, children, toc }: { eyebrow: string; title: string; intro?: ReactNode; children: ReactNode; toc?: { id: string; label: string }[] }) {
  const l = legal();
  return (
    <div className="home-in legal-wrap">
      {!l.final ? <p className="legal-draft" role="note"><b>Draft.</b> Printopia is in development preview. This page is being reviewed and may change before launch; text in brackets is still to be confirmed.</p> : null}
      <div className="legal-grid">
        {toc ? <nav className="legal-toc" aria-label="On this page"><b>On this page</b>{toc.map((t) => <a key={t.id} href={`#${t.id}`}>{t.label}</a>)}</nav> : null}
        <article className="legal">
          <span className="home-eyebrow legal-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="legal-updated">Last updated {LEGAL_UPDATED}</p>
          {intro ? <div className="legal-intro">{intro}</div> : null}
          {children}
        </article>
      </div>
    </div>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section id={id}><h2>{title}</h2>{children}</section>;
}
