import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { today } from "@/lib/format";

/** Count a profile view (people outside the organization; obvious bots skipped). One upsert. */
export async function countProfileView(orgId: string) {
  await db.execute(sql`insert into profile_views (org_id, day, views) values (${orgId}, ${today()}, 1)
    on conflict (org_id, day) do update set views = profile_views.views + 1`);
}

export const isBot = (ua: string | null) => !ua || /bot|crawl|spider|slurp|preview|fetch|monitor|curl|wget|headless/i.test(ua);

/** Last 30 days, from our own records only. */
export async function statsFor(orgId: string) {
  const [r] = (await db.execute(sql`select
    (select coalesce(sum(views), 0) from profile_views where org_id = ${orgId} and day > (now() at time zone 'Africa/Nairobi')::date - 30)::int as views,
    (select count(*) from messages where to_org_id = ${orgId} and created_at > now() - interval '30 days')::int as messages,
    (select count(*) from bids where org_id = ${orgId} and created_at > now() - interval '30 days')::int as quotes,
    (select count(*) from bids where org_id = ${orgId} and status = 'awarded' and updated_at > now() - interval '30 days')::int as won,
    (select count(*) from saved_items s join posts p on p.id = s.item_id where s.item_type = 'post' and p.org_id = ${orgId} and s.created_at > now() - interval '30 days')::int as saves,
    (select count(*) from post_reactions r join posts p on p.id = r.post_id where p.org_id = ${orgId} and r.created_at > now() - interval '30 days')::int as reactions`)).rows as { views: number; messages: number; quotes: number; won: number; saves: number; reactions: number }[];
  const days = (await db.execute(sql`select day::text as day, views from profile_views where org_id = ${orgId} and day > (now() at time zone 'Africa/Nairobi')::date - 30 order by day`)).rows as { day: string; views: number }[];
  return { ...r, days };
}
