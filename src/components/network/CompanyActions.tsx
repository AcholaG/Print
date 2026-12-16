"use client";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { OpportunityCard } from "./OpportunityCard";
import { PostCard } from "./PostCard";
import { Empty } from "@/components/ui";
import type { Company } from "@/lib/model";
import { toggle, useDemo } from "@/lib/store";

export function CompanyActions({ company: c }: { company: Company }) {
  const data = useDemo();
  const following = data.following.includes(c.id);
  return (
    <div className="actions">
      <Link className="primary" href={`/messages?to=${encodeURIComponent(c.name)}`}>Contact company <MessageSquare size={17} /></Link>
      <button className="secondary" aria-pressed={following} onClick={() => toggle("following", c.id)}>{following ? "Following" : "+ Follow"}</button>
    </div>
  );
}

export function CompanyActivity({ company: c }: { company: Company }) {
  const data = useDemo();
  const posts = data.posts.filter((p) => p.authorId === c.id);
  const open = data.opportunities.filter((o) => o.ownerId === c.id && o.status === "Open");
  const products = data.products.filter((p) => p.supplierId === c.id);
  return (
    <>
      {open.length ? <><h2 className="section-heading">Open opportunities</h2>{open.map((o) => <OpportunityCard key={o.id} opportunity={o} />)}</> : null}
      {products.length ? (
        <>
          <h2 className="section-heading">Products and services</h2>
          <div className="company-grid">{products.map((p) => <article className="card product" key={p.id}><span className="tag">{p.category}</span><h3>{p.title}</h3><p>{p.description}</p></article>)}</div>
        </>
      ) : null}
      <h2 className="section-heading">Posts</h2>
      {posts.length ? posts.map((p) => <PostCard key={p.id} post={p} />) : <Empty>No posts yet.</Empty>}
    </>
  );
}
