import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, FileUp, Layers, PackageCheck, Repeat, Scale, Truck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { BOOK_TEMPLATES } from "@/lib/books";

export const metadata: Metadata = {
  title: "Print on Demand: books, booklets, magazines and catalogues | Printopia",
  description: "Set up a book, booklet, magazine, catalogue or brochure once, compare printers’ prices, order a proof copy, then print the quantity you need whenever you need it.",
};

// Describes what Print on Demand does today: no figures, no features still to come.
const steps = [
  { icon: Layers, title: "Set up the item", text: "Choose what you’re printing and its specification once: size, number of pages, inside paper, black & white, colour or mixed, cover, finish and binding." },
  { icon: FileUp, title: "Upload print files", text: "The inside pages as one print-ready PDF and the cover as a separate file. They stay private to your account and go only to the printer you order from." },
  { icon: Scale, title: "Compare printers", text: "See prices from every printer on Printopia that offers the product, for the number of copies you need, with turnaround times. Each price comes from that printer’s own price list." },
  { icon: PackageCheck, title: "Proof, then print", text: "Order one proof copy to check layout, colours, paper and binding. Then print the run, and reprint any quantity when you need more." },
];

const faqs = [
  { q: "What can I print this way?", a: `${BOOK_TEMPLATES.map((t) => t.name).join(", ")}.` },
  { q: "Who is it for?", a: "Publishers, schools, churches, NGOs, businesses and marketing teams that print the same booklets, books, magazines or catalogues more than once, in short or long runs." },
  { q: "What files do printers need?", a: "Usually a PDF of the inside pages, one page per page (not spreads), with 3 mm bleed and fonts embedded, and a separate cover file with the spine. Ask your printer for the spine width for your page count and paper." },
  { q: "How do I pay and receive the order?", a: "You pay the printer for each order on Printopia (in full or a deposit, as the printer sets). Collect from the printer, or choose one of their delivery options when you order." },
  { q: "What if I update my files?", a: "Upload the new version. Orders already placed keep the files they were placed with; new orders use the new files." },
];

export default async function PrintOnDemandPublicPage() {
  const s = await getSession();
  const start = s ? { href: "/workspace/print-on-demand/new", label: "Set up an item" } : { href: "/sign-up", label: "Create a free account" };
  return (
    <>
      <section className="home-hero proc-hero">
        <div className="home-in">
          <span className="home-eyebrow">Print on Demand</span>
          <h1>Books, booklets, magazines and catalogues, printed when you need them.</h1>
          <p>Set up the item once, compare printers’ prices, order a proof copy, then print the quantity you need, again and again.</p>
          <div className="proc-ctas">
            <Link className="hero-cta" href={start.href}>{start.label} <ArrowRight size={17} /></Link>
            {s ? <Link className="hero-cta ghost" href="/workspace/print-on-demand">Your items</Link> : null}
          </div>
          <p className="home-popular">Book printing · Booklet and magazine printing · Catalogues and company profiles · Brochures · Programmes · Menus · Documents</p>
        </div>
      </section>
      <div className="home-in home-body">
        <section>
          <div className="home-head"><div><h2>How it works</h2></div></div>
          <ol className="proc-steps">{steps.map((st, i) => (
            <li key={st.title}><span className="proc-num">{i + 1}</span><st.icon size={22} strokeWidth={1.7} /><b>{st.title}</b><p>{st.text}</p></li>
          ))}</ol>
        </section>
        <section className="proc-split">
          <div><h2>Reprint without starting again</h2><p className="muted">Your specification and files are saved. Print another run from the same printer or compare again.</p></div>
          <div className="proc-compare">
            <div><b><Repeat size={18} /> Reprints</b><ul><li>Same specification, any quantity</li><li>Latest files attached automatically</li><li>Every order listed on the item</li></ul></div>
            <div><b><Truck size={18} /> Delivery</b><ul><li>Collect from the printer</li><li>Or the printer’s delivery options</li><li>Fees shown before you order</li></ul></div>
          </div>
        </section>
        <section>
          <div className="home-head"><div><h2>Questions</h2></div></div>
          <div className="proc-faq">{faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        </section>
      </div>
    </>
  );
}
