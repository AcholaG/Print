import Link from "next/link";
import type { Metadata } from "next";
import { Empty, Notice, PageIntro } from "@/components/ui";
import { MessageForm } from "@/components/forms/WorkForms";
import { requireSession } from "@/lib/auth";
import { messagesFor, orgChoices } from "@/lib/data/misc";
import { timeAgo } from "@/lib/format";
import type { Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Messages | Printopia", robots: { index: false } };

export default async function MessagesPage({ searchParams }: { searchParams: Search }) {
  const s = await requireSession();
  const sp = await searchParams;
  const [list, choices] = await Promise.all([messagesFor(s.org.id), orgChoices(s.org.id)]);
  // Allow replying to anyone who wrote to you, individuals included.
  const extra = list.filter((x) => x.from.id !== s.org.id && !choices.some((c) => c.id === x.from.id)).map((x) => ({ id: x.from.id, name: x.from.name }));
  const all = [...choices, ...extra.filter((e, i) => extra.findIndex((x) => x.id === e.id) === i)];
  return (
    <>
      <PageIntro eyebrow="Messages" title="Messages" subtitle="Direct messages between organizations on Printopia." />
      {sp.sent ? <Notice>Message sent.</Notice> : null}
      <MessageForm choices={all} to={sp.to} />
      {list.length ? list.map(({ m, from, to }) => {
        const incoming = to.id === s.org.id;
        const other = incoming ? from : to;
        return (
          <article className={`card product message ${incoming ? "in" : "out"}`} key={m.id}>
            <span className="muted small">{incoming ? "From" : "To"} <Link href={`/companies/${other.slug}`}>{other.name}</Link> · {timeAgo(m.createdAt)}</span>
            <p className="pre">{m.body}</p>
            {incoming ? <Link className="text-btn" href={`/messages?to=${other.id}`}>Reply</Link> : null}
          </article>
        );
      }) : <Empty>No messages yet.</Empty>}
    </>
  );
}
