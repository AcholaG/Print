"use client";
import Link from "next/link";
import { useState } from "react";
import { Bookmark, MessageCircle, Send, ThumbsUp } from "lucide-react";
import { Avatar } from "@/components/ui";
import { ME, plural, type Post } from "@/lib/model";
import { toggle, update, useDemo } from "@/lib/store";

export function PostCard({ post: p }: { post: Post }) {
  const data = useDemo();
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const liked = data.liked.includes(p.id);
  const saved = data.saved.includes(p.id);
  const author = p.authorId === ME ? <Link href="/workspace">{p.author}</Link> : p.authorId ? <Link href={`/companies/${p.authorId}`}>{p.author}</Link> : p.author;
  return (
    <article className="card post">
      <div className="post-head">
        <Avatar name={p.author} role={p.role} />
        <div className="grow"><b className="plain-link">{author}</b><div className="muted small">{p.role} · {p.location} · {p.time}</div></div>
        <span className="tag">{p.kind}</span>
      </div>
      <p className="post-body">{p.body}</p>
      {p.kind === "Portfolio" ? (
        <div className="portfolio-art"><div className="art-box one" /><div className="art-box two" /><div className="art-box three" /><span>Portfolio showcase · sample artwork</span></div>
      ) : null}
      <div className="split small muted"><span>{plural(p.likes + (liked ? 1 : 0), "reaction")}</span><span>{plural(p.comments.length, "comment")}</span></div>
      <div className="post-actions">
        <button className={liked ? "active-text" : ""} aria-pressed={liked} onClick={() => toggle("liked", p.id)}><ThumbsUp size={17} /> Like</button>
        <button aria-expanded={open} onClick={() => { setOpen(!open); setComment(""); }}><MessageCircle size={17} /> Comment</button>
        <button className={saved ? "active-text" : ""} aria-pressed={saved} onClick={() => toggle("saved", p.id)}><Bookmark size={17} /> Save</button>
      </div>
      {open ? (
        <div className="comments">
          {p.comments.map((c, i) => <p key={i}>{c}</p>)}
          <form className="inline-form" onSubmit={(e) => {
            e.preventDefault();
            const text = comment.trim();
            if (!text) return;
            update((d) => ({ ...d, posts: d.posts.map((x) => (x.id === p.id ? { ...x, comments: [...x.comments, text] } : x)) }));
            setComment("");
          }}>
            <input aria-label="Comment" placeholder="Write a comment" value={comment} onChange={(e) => setComment(e.target.value)} required />
            <button className="primary" type="submit"><Send size={16} /><span>Send</span></button>
          </form>
        </div>
      ) : null}
    </article>
  );
}
