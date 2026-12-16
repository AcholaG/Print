"use client";
import Link from "next/link";
import { Bookmark, ChevronRight } from "lucide-react";
import { ME, money, plural, type Opportunity } from "@/lib/model";
import { toggle, useDemo } from "@/lib/store";

export function OpportunityCard({ opportunity: o }: { opportunity: Opportunity }) {
  const data = useDemo();
  const saved = data.saved.includes(o.id);
  const mine = o.ownerId === ME;
  const myBid = data.bids.find((b) => b.opportunityId === o.id && b.bidderId === ME);
  const received = data.bids.filter((b) => b.opportunityId === o.id).length;
  return (
    <article className="card job">
      <div className="split">
        <span className="tag">{o.kind}</span>
        <button className="icon-btn" aria-pressed={saved} aria-label={saved ? "Unsave opportunity" : "Save opportunity"} title={saved ? "Unsave" : "Save"} onClick={() => toggle("saved", o.id)}>
          <Bookmark fill={saved ? "currentColor" : "none"} size={19} />
        </button>
      </div>
      <h3><Link className="plain-link" href={`/opportunities/${o.id}`}>{o.title}</Link></h3>
      <p className="muted">{mine ? "Your request" : o.buyer} · {o.location}</p>
      <p>{o.specifications}</p>
      <div className="job-meta">
        <span><b>Quantity</b>{o.quantity}</span>
        <span><b>Deadline</b>{o.deadline}</span>
        <span><b>Budget</b>{o.budget ? money(o.currency, o.budget) : "Request a quote"}</span>
      </div>
      <div className="split">
        <span className={`status ${o.status !== "Open" ? "closed" : ""}`}>{o.status}</span>
        {mine ? (
          <Link className="secondary" href={`/workspace/requests/${o.id}`}>{plural(received, "quotation")} received <ChevronRight size={16} /></Link>
        ) : (
          <Link className="primary" href={`/opportunities/${o.id}`}>{myBid ? "Your quotation" : o.status === "Open" ? "View and quote" : "View"} <ChevronRight size={16} /></Link>
        )}
      </div>
    </article>
  );
}
