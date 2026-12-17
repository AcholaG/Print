import Link from "next/link";
import { LogoMark } from "@/components/Logo";

const columns = [
  { title: "For buyers", links: [["Procurement on Printopia", "/procurement"], ["Request a quotation", "/workspace/requests/new?kind=job"], ["Publish a tender", "/workspace/requests/new?kind=tender"], ["Find printing companies", "/companies?tab=printer"]] },
  { title: "For printers", links: [["Print jobs", "/jobs"], ["Corporate Jobs", "/tenders"], ["Trade printing", "/trade"]] },
  { title: "For suppliers", links: [["Supply requests", "/suppliers?tab=requests"], ["Supplier marketplace", "/suppliers"], ["List your business", "/sign-up?type=supplier"]] },
  { title: "Printopia", links: [["About", "/about"], ["Company directory", "/companies"], ["Industry feed", "/feed"], ["Join Printopia", "/sign-up"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-in">
        <div className="site-footer-brand">
          <Link className="brand" href="/"><LogoMark className="brand-logo" size={32} />Printopia</Link>
          <p>The business of print, connected. Printing companies, suppliers and the organizations that buy print across East Africa.</p>
        </div>
        {columns.map((c) => (
          <nav key={c.title} aria-label={c.title}><b>{c.title}</b>{c.links.map(([label, href]) => <Link key={href} href={href}>{label}</Link>)}</nav>
        ))}
      </div>
      <div className="site-footer-base">© {new Date().getFullYear()} Printopia · Development preview · <Link href="/about">About</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link></div>
    </footer>
  );
}
