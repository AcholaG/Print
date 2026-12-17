import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BadgeCheck, ClipboardList, FileSignature, History, Lock, Mail, Scale, Search, Star, Trophy, Users } from "lucide-react";
import { getSession } from "@/lib/auth";
import { PLANS } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Procurement for printing | Printopia",
  description: "Find printing businesses, run open or invite-only tenders, compare confidential bids side by side and award. Free for corporate buyers.",
};

// Everything on this page describes what Printopia does today. Keep it that way: no figures, no features still to come.
const steps = [
  { icon: Search, title: "Find and shortlist", text: "Browse printing businesses by category and location. See which are verified, their jobs completed on Printopia and ratings from clients. Add the ones you trust to your shortlist." },
  { icon: FileSignature, title: "Publish a tender", text: "Describe the specification, quantity, delivery location and closing date, with a budget if you want. Choose printing businesses or suppliers as bidders. Open it to all of them, or invite only businesses on your shortlist." },
  { icon: Scale, title: "Compare bids", text: "Bids arrive in your workspace, private to your organization. Compare price, lead time and terms side by side; the lowest price and fastest delivery are marked." },
  { icon: Trophy, title: "Award, deliver, rate", text: "Award with one click. Every bidder is told the outcome, without anyone’s prices. When the work is delivered, mark it completed and rate the business." },
];

const features = [
  { icon: Lock, title: "Confidential bids", text: "Only your organization sees the prices. Bidders never see each other’s bids, and award notices don’t include amounts." },
  { icon: Mail, title: "Invite-only tenders", text: "Keep a tender off the public lists and invite only your preferred or prequalified printers or suppliers. To everyone else it doesn’t exist." },
  { icon: BadgeCheck, title: "Verified businesses", text: "Printopia staff check a business’s registration document before it shows “Business verified”. It confirms registration; it isn’t a guarantee of quality." },
  { icon: Star, title: "Ratings from real jobs", text: "Only a client who awarded a job and marked it completed can rate the business. Rankings come from completed jobs and ratings, never from payment." },
  { icon: Users, title: "Your team", text: `Colleagues work in the same procurement workspace, with owner, admin and member roles. The free plan includes ${PLANS.free.teamSeats} people.` },
  { icon: History, title: "A record of every tender", text: "Each tender keeps its specification, the invitations sent, the bids received, the award and the review in one place." },
];

const faqs = [
  { q: "What does it cost a buyer?", a: "Nothing. Corporate clients post tenders and print jobs, compare bids and award for free. Paid plans are optional extras for printing businesses and suppliers." },
  { q: "Who can see our tender?", a: "An open tender is listed on Printopia for the account type you choose (printers or suppliers). An invite-only tender is visible only to your organization and the businesses you invite." },
  { q: "Who can see the bids?", a: "Only people in your organization. A bidder sees its own bid and the outcome, never anyone else’s price." },
  { q: "How do we invite our existing printers?", a: "If they’re on Printopia, add them to your shortlist from their profile and invite them when you publish. If they aren’t yet, ask them to create a free printing business account." },
  { q: "Is Printopia part of the contract?", a: "No. Printopia helps you find businesses, collect and compare bids and record the award. The order, delivery and payment are agreed directly between you and the business you choose." },
];

export default async function ProcurementPage() {
  const s = await getSession();
  const corporate = s?.org.kind === "corporate";
  const primary = corporate ? { href: "/workspace/requests/new?kind=tender", label: "Publish a tender" } : s ? { href: "/companies?tab=printer", label: "Find printing businesses" } : { href: "/sign-up?type=corporate", label: "Create a free corporate account" };
  const secondary = corporate ? { href: "/workspace/shortlist", label: "Your shortlist" } : { href: "/companies?tab=printer", label: "Browse printing businesses" };
  return (
    <>
      <section className="home-hero proc-hero">
        <div className="home-in">
          <span className="home-eyebrow">For procurement teams</span>
          <h1>Procure printing with confidence.</h1>
          <p>Find printing businesses, run open or invite-only tenders, compare confidential bids side by side and award, with a record of every step.</p>
          <div className="proc-ctas">
            <Link className="hero-cta" href={primary.href}>{primary.label} <ArrowRight size={17} /></Link>
            {s && !corporate ? null : <Link className="hero-cta ghost" href={secondary.href}>{secondary.label}</Link>}
          </div>
          <p className="home-popular">Free for buyers · Bids private to your organization · Kenya and East Africa</p>
        </div>
      </section>

      <div className="home-in home-body">
        <section>
          <div className="home-head"><div><h2>How it works</h2><p className="muted">From finding a printer to rating the job, in your procurement workspace.</p></div></div>
          <ol className="proc-steps">{steps.map((st, i) => (
            <li key={st.title}><span className="proc-num">{i + 1}</span><st.icon size={22} strokeWidth={1.7} /><b>{st.title}</b><p>{st.text}</p></li>
          ))}</ol>
        </section>

        <section>
          <div className="home-head"><div><h2>Built for buying print</h2><p className="muted">What your team gets, today.</p></div></div>
          <div className="proc-features">{features.map((f) => (
            <div key={f.title}><f.icon size={22} strokeWidth={1.7} /><b>{f.title}</b><p>{f.text}</p></div>
          ))}</div>
        </section>

        <section className="proc-split">
          <div>
            <h2>Open or invite-only: your choice, per tender</h2>
            <p className="muted">Use an open tender to reach new suppliers. Use invite-only for confidential work, framework suppliers or prequalified vendors.</p>
          </div>
          <div className="proc-compare">
            <div><b><ClipboardList size={18} /> Open tender</b><ul><li>Listed under Tenders on Printopia</li><li>Eligible printers or suppliers can bid</li><li>You can still invite businesses from your shortlist</li></ul></div>
            <div><b><Lock size={18} /> Invite-only tender</b><ul><li>Not listed or searchable</li><li>Only invited businesses can open it and bid</li><li>Invite more from your shortlist while it’s open</li></ul></div>
          </div>
        </section>

        <section>
          <div className="home-head"><div><h2>Questions</h2></div></div>
          <div className="proc-faq">{faqs.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
        </section>

        <section className="home-join">
          <div><h2>Start your first tender</h2><p>Set up your organization’s procurement workspace in a few minutes.</p></div>
          <div className="proc-final">
            <Link className="hero-cta" href={primary.href}>{primary.label} <ArrowRight size={17} /></Link>
            <Link className="hero-cta ghost" href="/companies?tab=printer">See printing businesses</Link>
          </div>
        </section>
      </div>
    </>
  );
}
