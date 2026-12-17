import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { OrgKind } from "@/lib/accounts";
import { reputationFields } from "./orgs";

/** Who keeps a shortlist and invites to private tenders: corporate clients. Who can be on one: printers and suppliers. */
export const canShortlist = (kind: OrgKind) => kind === "corporate";
export const shortlistable = (kind: OrgKind) => kind === "printer" || kind === "supplier";

const o = schema.organizations;

/** The organization's shortlist, best record first. Suspended businesses are left out. */
export async function shortlistOf(orgId: string) {
  return db.select({ org: o, ...reputationFields, addedAt: schema.shortlists.createdAt }).from(schema.shortlists)
    .innerJoin(o, eq(o.id, schema.shortlists.memberOrgId))
    .where(and(eq(schema.shortlists.orgId, orgId), isNull(o.suspendedAt)))
    .orderBy(sql`${o.verifiedAt} is null`, o.name);
}

export async function isShortlisted(orgId: string, memberOrgId: string) {
  const [row] = await db.select({ x: sql`1` }).from(schema.shortlists)
    .where(and(eq(schema.shortlists.orgId, orgId), eq(schema.shortlists.memberOrgId, memberOrgId))).limit(1);
  return !!row;
}
