import Link from "next/link";
import type { Metadata } from "next";
import { ContactEmail, Entity, LegalPage, Section } from "@/components/legal/Legal";

export const metadata: Metadata = { title: "Terms of use | Printopia", description: "The terms for using Printopia." };

const toc = [
  { id: "about", label: "About these terms" }, { id: "accounts", label: "Accounts and teams" }, { id: "role", label: "What Printopia does" }, { id: "orders", label: "Orders and payments" },
  { id: "work", label: "Jobs, tenders and bids" }, { id: "content", label: "Your content" }, { id: "rules", label: "Acceptable use" },
  { id: "reviews", label: "Ratings and reviews" }, { id: "verification", label: "Verification" }, { id: "plans", label: "Paid plans" },
  { id: "moderation", label: "Moderation and suspension" }, { id: "liability", label: "Liability" }, { id: "changes", label: "Changes and ending" },
  { id: "law", label: "Governing law" }, { id: "contact", label: "Contact" },
];

export default function TermsPage() {
  return (
    <LegalPage eyebrow="Legal" title="Terms of use" toc={toc}
      intro={<p>These terms are an agreement between you and <Entity /> (“Printopia”, “we”), which runs the Printopia website. By creating an account or using Printopia you agree to them. Please also read our <Link href="/privacy">Privacy policy</Link>.</p>}>
      <Section id="about" title="1. About these terms">
        <p>If you use Printopia for an organization, you confirm that you are allowed to act for it, and these terms bind that organization. You must be at least 18 years old.</p>
      </Section>

      <Section id="accounts" title="2. Accounts and teams">
        <ul>
          <li>Give accurate details and keep them up to date. Keep your password to yourself; you are responsible for what is done with your login.</li>
          <li>Each login belongs to one organization. An organization’s owners and admins can invite colleagues, change their roles and remove them, and are responsible for who has access.</li>
          <li>Tell us straight away at <ContactEmail /> if you think someone else is using your account.</li>
        </ul>
      </Section>

      <Section id="role" title="3. What Printopia does, and doesn’t do">
        <p>Printopia is a marketplace. It helps clients find printing businesses and suppliers, collect and compare quotations and bids, order priced services and products, pay for them online, and rate completed work. <b>Each order or contract is between the buyer and the seller</b>: the seller is responsible for the work or goods, and the buyer for paying and for the artwork they supply. Printopia provides the platform and arranges payment through Paystack, but is not a party to the order and doesn’t guarantee that any user will perform.</p>
      </Section>

      <Section id="orders" title="3a. Orders and payments">
        <ul>
          <li><b>Prices.</b> Sellers set their own prices. The total is calculated by Printopia from the seller’s prices and your choices, and shown before you order.</li>
          <li><b>Paying.</b> Online payments are processed by Paystack and go directly to the seller’s account; Printopia’s commission is deducted automatically. A seller may ask for full payment when you order, or a deposit with the balance due before collection or dispatch. A payment counts only once Paystack confirms it. Until online payment is switched on, you pay the seller directly and the seller records the payment.</li>
          <li><b>Delivery.</b> Sellers set their own delivery options (area, method and fee). A fixed delivery fee is added to the order total and paid with it; Printopia takes no commission on it. Where the fee is agreed per order, you settle it directly with the seller or the rider. The seller is responsible for getting the order to you as agreed.</li>
          <li><b>Your artwork.</b> Only upload designs you own or are allowed to use. Design files are shared only with the seller and Printopia staff.</li>
          <li><b>Proofs and samples.</b> When an order includes design or a sample, the seller sends a proof or sample to approve before production. Check it carefully: once you approve, the seller prints what you approved.</li>
          <li><b>Cancelling.</b> You can cancel an order before you pay. After payment, a seller may cancel before production, and any amount paid is refunded through Paystack. Other cancellations and refunds are agreed between buyer and seller, as the law requires.</li>
          <li><b>For sellers.</b> By setting up payouts you agree to Printopia’s commission shown on your Payouts page (fixed on each order when it’s placed) and to Paystack’s terms; Paystack’s fees are deducted from your settlement. Deliver what you sell at the price shown, and keep buyers’ files and details confidential.</li>
        </ul>
      </Section>

      <Section id="work" title="4. Jobs, tenders and bids">
        <ul>
          <li>Post only genuine requests that you intend to award, with honest specifications and closing dates.</li>
          <li>A bid or quotation is an offer from your business to the client. Make sure you can deliver what you quote.</li>
          <li>Bids are private: only the client’s organization sees them. Award notices sent to other bidders don’t include prices.</li>
          <li>Invite-only tenders are shared only with the businesses invited. If you are invited, keep the tender’s details confidential unless the client agrees otherwise.</li>
          <li>Tenders from Industrial Journal are labelled. Bids on them are shared with Industrial Journal so the manufacturer can compare and award there.</li>
        </ul>
      </Section>

      <Section id="content" title="5. Your content">
        <p>You keep ownership of what you post: profiles, logos, photos, posts, listings, messages, requests and bids. You give Printopia a non-exclusive, royalty-free licence to host, store, display and process that content to run the service (for example, showing your profile and posts to other users). The licence ends when the content is deleted, except for copies we must keep by law or that others have already received, such as messages.</p>
        <p>Only post content you have the right to share. Don’t post other people’s confidential information or personal data without a lawful reason.</p>
      </Section>

      <Section id="rules" title="6. Acceptable use">
        <p>Don’t use Printopia to:</p>
        <ul>
          <li>post false, misleading or fraudulent requests, bids, profiles or reviews, or pretend to be someone else;</li>
          <li>collude on bids, fix prices, or try to see other businesses’ bids;</li>
          <li>send spam or unsolicited marketing, or harvest other users’ contact details;</li>
          <li>post unlawful, infringing, defamatory, hateful or harmful content, or malware;</li>
          <li>interfere with the service, get around its security or limits, or access it with automated tools other than our published integrations.</li>
        </ul>
      </Section>

      <Section id="reviews" title="7. Ratings and reviews">
        <p>Only the client on a job that was awarded and marked completed on Printopia can rate the business. Reviews must be honest and about that job. We don’t edit reviews, and we don’t let anyone pay to change a rating or ranking. We may hide a review that breaks these terms.</p>
      </Section>

      <Section id="verification" title="8. Business verification">
        <p>“Business verified” means our staff checked the registration document a business sent us against the details it gave. It confirms the business is registered. It is not an endorsement or a guarantee of quality, capacity or conduct. Do your own checks before awarding work.</p>
      </Section>

      <Section id="plans" title="9. Paid plans">
        <ul>
          <li>Posting, quoting and bidding are free. Paid plans for printing businesses and suppliers only add extras, such as more photos per post, more team members, a labelled place in the Featured strip and profile statistics.</li>
          <li>Prices are shown on the Plan page in your workspace and may change before launch. Payments are processed by Paystack; a plan becomes active only once Paystack confirms the payment. Plans run for the months paid and do not renew automatically.</li>
          <li>If you think you were charged in error, contact us at <ContactEmail />. Refunds are handled as required by law.</li>
        </ul>
      </Section>

      <Section id="moderation" title="10. Moderation and suspension">
        <p>Anyone can report content or an account. We may hide content, or suspend an organization, that breaks these terms or the law, or that puts other users at risk. We will tell you why when we can. If you think we got it wrong, contact us.</p>
      </Section>

      <Section id="liability" title="11. Liability">
        <p>Printopia is provided as it is, while in development preview. We work to keep it available and secure but can’t promise it will always be uninterrupted or error-free. To the extent the law allows, we are not liable for the acts or omissions of users, for the work or goods they supply, or for indirect or consequential loss such as lost profits. Nothing in these terms limits any liability that cannot be limited by law.</p>
      </Section>

      <Section id="changes" title="12. Changes and ending">
        <p>We may update these terms. If a change matters, we will tell you in advance on the site or by email, and ask you to accept the new version before you continue using your workspace. We keep a record of which version you accepted and when. You can stop using Printopia at any time and ask us to close your account at <ContactEmail />. We may close accounts that break these terms.</p>
      </Section>

      <Section id="law" title="13. Governing law">
        <p>These terms are governed by the laws of Kenya, and the courts of Kenya have jurisdiction, unless the law of your country gives you a right to use your local courts.</p>
      </Section>

      <Section id="contact" title="14. Contact">
        <p><Entity /> · <ContactEmail /></p>
      </Section>
    </LegalPage>
  );
}
