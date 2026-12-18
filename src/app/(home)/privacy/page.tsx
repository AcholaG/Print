import Link from "next/link";
import type { Metadata } from "next";
import { Address, ContactEmail, Entity, LegalPage, Section } from "@/components/legal/Legal";

export const metadata: Metadata = { title: "Privacy policy | Printopia", description: "What personal data Printopia collects, why, who we share it with and your rights." };

const toc = [
  { id: "who", label: "Who we are" }, { id: "collect", label: "What we collect" }, { id: "public", label: "What others can see" },
  { id: "why", label: "Why we use it" }, { id: "share", label: "Who we share it with" }, { id: "transfers", label: "Where it is stored" },
  { id: "keep", label: "How long we keep it" }, { id: "cookies", label: "Cookies" }, { id: "security", label: "Security" },
  { id: "rights", label: "Your rights" }, { id: "children", label: "Children" }, { id: "changes", label: "Changes" },
];

// Keep this page in step with what the code actually stores and shares (src/db/schema.ts, lib/email, lib/billing,
// lib/integrations). If a new kind of personal data or a new service provider is added, update it.
export default function PrivacyPage() {
  return (
    <LegalPage eyebrow="Legal" title="Privacy policy" toc={toc}
      intro={<p>This policy explains what personal data Printopia collects, why, who we share it with and the choices you have. We aim to meet Kenya’s Data Protection Act, 2019. See also our <Link href="/terms">Terms of use</Link>.</p>}>
      <Section id="who" title="1. Who we are">
        <p><Entity /> runs Printopia and is the data controller for the personal data described here. Address: <Address />. For anything about your data, contact <ContactEmail />.</p>
      </Section>

      <Section id="collect" title="2. What we collect">
        <table className="legal-table">
          <thead><tr><th scope="col">Data</th><th scope="col">Details</th></tr></thead>
          <tbody>
            <tr><td>Account</td><td>Your name, email address and password (stored only as a one-way hash), whether you confirmed your email, your notification setting, your role in your organization, and which version of the Terms of use and this policy you accepted and when.</td></tr>
            <tr><td>Organization profile</td><td>Name, location, description, categories, specialities, website, phone number, logo, products and services.</td></tr>
            <tr><td>What you post and send</td><td>Feed posts and photos, comments and likes, print jobs and tenders, bids and quotations, messages, saved items, shortlists, ratings and reviews, and reports you make.</td></tr>
            <tr><td>Team invitations</td><td>The email address of a colleague you invite, and who invited them.</td></tr>
            <tr><td>Business verification</td><td>The registration number, tax PIN if given, and registration document you send us.</td></tr>
            <tr><td>Orders</td><td>What you ordered or sold, prices, quantities, notes, delivery address, the order’s timeline, and design files, proofs and sample photos (kept in private storage, shared only between the buyer, the seller and Printopia staff).</td></tr>
            <tr><td>Print on Demand</td><td>Items you set up to print (name, publisher, version and specification) and their inside-page and cover files, kept in private storage. Only your organization can see them; the files go to a printer only when you order from that printer, and stay with that order.</td></tr>
            <tr><td>Printopia app</td><td>When you sign in on the app: the device name it reports and a sign-in token (stored hashed). If you allow notifications, a push token from Expo, our notification provider, used only to send you the same account notifications we email (never marketing). Signing out or turning notifications off removes it.</td></tr>
            <tr><td>Order payments and payouts</td><td>Amounts, status and Paystack references for order payments. For sellers: the bank, the last four digits of the account and the account name, and a Paystack subaccount code; the full account number goes to Paystack.</td></tr>
            <tr><td>Plan payments</td><td>The plan, amount, currency, status and Paystack reference. Card and mobile-money details go to Paystack, not to us.</td></tr>
            <tr><td>Sign-in and security</td><td>A session cookie and session records (stored as hashes), one-time email links (stored as hashes), and technical logs our hosting provider keeps when you use the site, such as IP address, browser and the page requested.</td></tr>
            <tr><td>Profile statistics</td><td>A daily count of profile views for each business. We don’t record who viewed a profile.</td></tr>
          </tbody>
        </table>
        <p>If your organization uses Industrial Journal, Industrial Journal may send us your company name and, when you open Printopia from there, your name and email address so we can sign you in.</p>
      </Section>

      <Section id="public" title="3. What other people can see">
        <ul>
          <li><b>Public:</b> organization profiles (except individual clients’ profiles are not listed in the directory or search engines), feed posts and comments, open print jobs and tenders with the name of the organization that posted them, and reviews with the reviewer’s organization name.</li>
          <li><b>Only the client’s organization:</b> bids and quotations on its requests.</li>
          <li><b>Only the buyer and the seller:</b> an order, its files and its payments.</li>
          <li><b>Only the invited businesses:</b> invite-only tenders.</li>
          <li><b>Only the two organizations:</b> messages between them.</li>
          <li><b>Only your organization:</b> your shortlist, saved items, team and payments.</li>
          <li><b>Only Printopia staff:</b> verification documents, and reports.</li>
        </ul>
      </Section>

      <Section id="why" title="4. Why we use your data">
        <ul>
          <li><b>To provide the service you signed up for</b> (performing our contract with you): your account, profile, requests, bids, messages, awards and reviews.</li>
          <li><b>To send account emails:</b> confirming your email, password resets, team invitations, and notifications about your own work (new quotations, awards, invitations to bid, messages, reviews). You can turn notifications off under Account; account emails are always sent. We don’t send marketing emails.</li>
          <li><b>To keep Printopia safe and fair</b> (our legitimate interests): verification, moderation of reports, preventing abuse and fraud, and security logs.</li>
          <li><b>To take payments</b> for orders (paid to sellers through Paystack) and paid plans, and to keep payment records as the law requires.</li>
        </ul>
        <p>We don’t sell personal data, and we don’t use it for advertising.</p>
      </Section>

      <Section id="share" title="5. Who we share it with">
        <p>We use these service providers to run Printopia. They process data on our behalf, under contract:</p>
        <ul>
          <li><b>Cloudflare</b>: hosting, security, and storage of logos and photos.</li>
          <li><b>Neon</b>: our database.</li>
          <li><b>Resend</b>: sending emails.</li>
          <li><b>Expo</b>: delivering push notifications to the Printopia app (it receives the push token and the notification text).</li>
          <li><b>Paystack</b>: processing order and plan payments, and paying sellers (Paystack receives the seller’s bank account details).</li>
        </ul>
        <p><b>Industrial Journal:</b> for tenders that came from Industrial Journal, the bids on them (business name, price, lead time and terms, with the business’s jobs completed and rating) are shared with Industrial Journal so the manufacturer can compare and award there.</p>
        <p>We may also share data when the law requires it, to protect people’s safety, or as part of a sale or reorganization of the business, in which case this policy continues to apply.</p>
      </Section>

      <Section id="transfers" title="6. Where it is stored">
        <p>Our database is hosted in the United Kingdom and our website runs on Cloudflare’s global network, so your data may be processed outside Kenya. We use providers that protect personal data under contract and apply appropriate safeguards, as the Data Protection Act requires.</p>
      </Section>

      <Section id="keep" title="7. How long we keep it">
        <p>We keep your data while your account is open. When you ask us to close your account, we delete your login and, if you are its last member, your organization and what it posted, except records we must keep longer by law, such as payment records for tax. Sign-in sessions expire after 30 days. Password-reset links work for one hour; email-confirmation and team-invitation links expire after a few days. Each works only once.</p>
      </Section>

      <Section id="cookies" title="8. Cookies">
        <p>We use one essential cookie that keeps you signed in. We don’t use advertising or analytics cookies.</p>
      </Section>

      <Section id="security" title="9. Security">
        <p>Passwords are stored as one-way hashes, connections are encrypted, verification documents are kept out of public storage and only staff can open them, and uploaded images are checked before they are stored. No system is perfectly secure; if a breach affects your data, we will tell you and the Data Protection Commissioner as the law requires.</p>
      </Section>

      <Section id="rights" title="10. Your rights">
        <p>Under the Data Protection Act you can ask to be told how we use your data, get a copy of it, correct it, delete it, object to or restrict how we use it, and move it to another service. You can update most details yourself in your workspace. For anything else, write to <ContactEmail />; we will answer within the time the law allows.</p>
        <p>If you are unhappy with how we handle your data, you can complain to the Office of the Data Protection Commissioner (ODPC) in Kenya.</p>
      </Section>

      <Section id="children" title="11. Children">
        <p>Printopia is for businesses and adults. It isn’t meant for anyone under 18, and we don’t knowingly collect their data.</p>
      </Section>

      <Section id="changes" title="12. Changes">
        <p>If we change this policy in a way that matters, we will tell you on the site or by email before the change takes effect.</p>
      </Section>
    </LegalPage>
  );
}
