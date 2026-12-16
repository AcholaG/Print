import Link from "next/link";
import type { Metadata } from "next";
import { ContactEmail, Entity, LegalPage, Section } from "@/components/legal/Legal";
import { ACCOUNT, type OrgKind } from "@/lib/accounts";

export const metadata: Metadata = {
  title: "About Printopia",
  description: "Printopia connects printing businesses, suppliers and the organizations that buy print across Kenya and East Africa.",
};

const kinds: OrgKind[] = ["printer", "supplier", "corporate", "individual"];

export default function AboutPage() {
  return (
    <LegalPage eyebrow="About" title="About Printopia"
      intro={<p>Printopia is a business network for the printing industry in Kenya and East Africa. Printing businesses, suppliers and the organizations that buy print find each other, ask for quotations, run tenders and build a reputation from work actually delivered.</p>}>
      <Section id="who" title="Who it’s for">
        <ul className="legal-cards">{kinds.map((k) => <li key={k}><b>{ACCOUNT[k].label}</b><span>{ACCOUNT[k].blurb}</span></li>)}</ul>
      </Section>

      <Section id="how" title="How it works">
        <p>Clients post print jobs and tenders. Printing businesses send quotations and bids, which only the client can see. The client compares them, awards the work and, once it’s delivered, marks it completed and rates the business. Printing businesses also subcontract to each other through trade printing and ask suppliers for paper, inks, machinery and services.</p>
        <p>Corporate clients can keep a shortlist of printing businesses and run <Link href="/procurement">invite-only tenders</Link> that only the invited businesses can see. Businesses share their work and news on the <Link href="/feed">industry feed</Link>.</p>
      </Section>

      <Section id="principles" title="How we keep it fair">
        <ul>
          <li><b>Bids are private.</b> Only the client sees the prices. Competing businesses never see each other’s bids.</li>
          <li><b>Reputation comes from real work.</b> A business’s jobs completed and ratings come only from jobs awarded and completed on Printopia. Only the client on a completed job can rate it.</li>
          <li><b>Paid placement is labelled.</b> Businesses on a paid plan can appear in a “Featured” strip, always marked as paid. Payment never changes the rankings.</li>
          <li><b>Verification means what it says.</b> “Business verified” means our staff checked the business’s registration document. It confirms the business is registered; it isn’t a guarantee of quality.</li>
          <li><b>No invented numbers.</b> Every count you see on Printopia comes from our own records.</li>
        </ul>
      </Section>

      <Section id="partners" title="Industrial Journal">
        <p>Manufacturers who use Industrial Journal can send their printing tenders to Printopia. Those tenders are labelled “via Industrial Journal”, and the bids on them are shared with Industrial Journal so the manufacturer can compare and award there.</p>
      </Section>

      <Section id="company" title="Who runs Printopia">
        <p>Printopia is operated by <Entity />. It is in development preview: features and prices may change before launch.</p>
        <p>Contact: <ContactEmail />. See also our <Link href="/terms">Terms of use</Link> and <Link href="/privacy">Privacy policy</Link>.</p>
      </Section>
    </LegalPage>
  );
}
