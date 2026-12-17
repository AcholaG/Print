import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, FileUp, PackageCheck, Repeat, Scale, Truck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { BOOK_TEMPLATES } from "@/lib/books";

export const metadata: Metadata = {
  title: "Print your book, magazine or catalogue | Printopia",
  description: "Set up a book, magazine, catalogue or brochure once, compare prices from printers, order a proof copy, then order print runs whenever you need them.",
};

// Describes what the bookshelf does today: no figures, no features still to come.
const steps = [
  { icon: BookOpen, title: "Add your title", text: "Choose what you’re printing and set its specification once: trim size, number of pages, inside paper, black & white, colour or mixed, cover, finish and binding. Add the ISBN if it has one." },
  { icon: FileUp, title: "Upload your files", text: "The interior as one print-ready PDF of all inside pages, and the cover as a separate file. They stay private to your account and are sent only to the printer you order from." },
  { icon: Scale, title: "Compare printers", text: "See prices from every printer on Printopia that offers your product, for the number of copies you need, with turnaround times. Each price comes from that printer’s own price list." },
  { icon: PackageCheck, title: "Proof, then print", text: "Order a single proof copy to check the layout, colours, paper and binding. When you’re happy, order the print run, and reorder any time from your bookshelf." },
];

const faqs = [
  { q: "What can I print this way?", a: `${BOOK_TEMPLATES.map((t) => t.name).join(", ")}.` },
  { q: "Do I need an ISBN?", a: "Only if you will sell the book through bookshops or libraries that ask for one. In Kenya, ISBNs are issued by the Kenya National Library Service. Put the ISBN and barcode on your cover file; Printopia checks that the number you enter is valid." },
  { q: "What files do printers need?", a: "Usually a PDF of the inside pages, one page per page (not spreads), with 3 mm bleed and fonts embedded, and a separate cover file with the spine. Ask your printer for the spine width for your page count and paper." },
  { q: "How do I pay and get my books?", a: "You pay the printer for each order on Printopia (in full or a deposit, as the printer sets). Collect from the printer, or choose one of their delivery options when you order." },
  { q: "If I change my files later?", a: "Upload the new version on your bookshelf. Orders already placed keep the files they were placed with; new orders use the new files." },
];

export default async function PublishPage() {
  const s = await getSession();
  const start = s ? { href: "/workspace/books/new", label: "Add a title" } : { href: "/sign-up?type=individual", label: "Create a free account" };
  return (
    <>
      <section className="home-hero proc-hero">
        <div className="home-in">
          <span className="home-eyebrow">For authors, publishers and marketing teams</span>
          <h1>Print your book, magazine or catalogue.</h1>
          <p>Set it up once on your bookshelf, compare prices from printers, order a proof copy, then order print runs whenever you need them.</p>
          <div className="proc-ctas">
            <Link className="hero-cta" href={start.href}>{start.label} <ArrowRight size={17} /></Link>
            {s ? <Link className="hero-cta ghost" href="/workspace/books">Your bookshelf</Link> : null}
          </div>
          <p className="home-popular">Books · Magazines · Catalogues and company profiles · Brochures · Programmes · Menus · Documents</p>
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
          <div><h2>Reprint without starting again</h2><p className="muted">Your specification and files stay on your bookshelf. Order another run from the same printer or compare again.</p></div>
          <div className="proc-compare">
            <div><b><Repeat size={18} /> Reorders</b><ul><li>Same specification, any quantity</li><li>Latest files attached automatically</li><li>Every order listed on the title</li></ul></div>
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
