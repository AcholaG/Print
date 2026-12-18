import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { canPost } from "@/lib/accounts";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Request a Quote | Printopia" };

export default async function RequestQuotePage() {
  const session = await getSession();
  const requestPath = "/workspace/requests/new?kind=job";
  if (session && canPost(session.org.kind, "print_job")) redirect(requestPath);

  return (
    <div className="home-in home-body">
      <section className="card padded quote-entry">
        <h1>Request a printing quote</h1>
        {session ? (
          <>
            <p>Print clients request quotes. If you need a production partner for your printing business, use Trade Printing.</p>
            <div className="market-hero-actions">
              {session.org.kind === "printer" ? <Link className="primary" href="/workspace/requests/new?kind=trade">Post a trade printing request</Link> : null}
              <Link className="secondary" href="/companies?tab=printer">Browse printers</Link>
            </div>
          </>
        ) : (
          <>
            <p>Share what you need printed, how many you need and where it should be delivered. Compare the quotes you receive in your workspace.</p>
            <div className="market-hero-actions">
              <Link className="primary" href="/sign-up?type=corporate&intent=quote">Request as a company</Link>
              <Link className="secondary" href="/sign-up?type=individual&intent=quote">Request as an individual</Link>
            </div>
            <p>Already have an account? <Link href={`/sign-in?next=${encodeURIComponent(requestPath)}`}>Sign in to request a quote</Link></p>
          </>
        )}
      </section>
    </div>
  );
}
