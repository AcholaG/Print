"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { emailOk, requireSession } from "@/lib/auth";
import { canShortlist } from "@/lib/data/shortlists";
import { notifyInvited } from "@/lib/notify";
import { today } from "@/lib/format";

const uuid = z.string().uuid();
const back = (form: FormData, fallback: string) => {
  const to = String(form.get("back") ?? "");
  return to.startsWith("/") && !to.startsWith("//") ? to : fallback;
};

/** Add a printer or supplier to the organization's shortlist, or take it off. Any member of a corporate client may. */
export async function toggleShortlist(form: FormData) {
  const s = await requireSession();
  const target = uuid.safeParse(form.get("orgId"));
  if (!target.success || !canShortlist(s.org.kind) || target.data === s.org.id) redirect(back(form, "/companies"));
  if (form.get("remove") === "1") {
    await db.delete(schema.shortlists).where(and(eq(schema.shortlists.orgId, s.org.id), eq(schema.shortlists.memberOrgId, target.data)));
  } else {
    // Only active printers or suppliers can be shortlisted: checked in the same statement.
    await db.execute(sql`insert into shortlists (org_id, member_org_id)
      select ${s.org.id}, id from organizations where id = ${target.data} and kind in ('printer', 'supplier') and suspended_at is null
      on conflict do nothing`);
  }
  revalidatePath("/workspace/shortlist");
  redirect(back(form, "/workspace/shortlist"));
}

/**
 * Invite more shortlisted businesses to one of your open tenders. One statement: only businesses on your own shortlist,
 * only for your own open tender, and nobody twice. Each newly invited business is emailed.
 */
export async function inviteToTender(form: FormData) {
  const s = await requireSession();
  const id = uuid.parse(form.get("opportunityId"));
  const ids = form.getAll("invite").map(String).filter((x) => uuid.safeParse(x).success);
  if (!ids.length || !emailOk(s) || s.org.suspendedAt) redirect(`/workspace/requests/${id}`);
  const rows = (await db.execute(sql`insert into opportunity_invitations (opportunity_id, org_id, invited_by)
    select o.id, sl.member_org_id, ${s.user.id} from opportunities o
      join shortlists sl on sl.org_id = o.org_id and sl.member_org_id in (${sql.join(ids.map((x) => sql`${x}`), sql`, `)})
      join organizations m on m.id = sl.member_org_id and m.kind::text = o.tender_audience::text and m.suspended_at is null
    where o.id = ${id} and o.org_id = ${s.org.id} and o.kind = 'tender' and o.status = 'open' and o.closes_on >= ${today()}
    on conflict do nothing
    returning org_id, (select title from opportunities where id = ${id}) as title, (select closes_on::text from opportunities where id = ${id}) as closes_on`)).rows as { org_id: string; title: string; closes_on: string }[];
  if (rows.length) notifyInvited({ id, title: rows[0].title, closesOn: rows[0].closes_on }, s.org.name, rows.map((r) => r.org_id));
  revalidatePath(`/workspace/requests/${id}`);
  redirect(`/workspace/requests/${id}?invited=${rows.length}`);
}
