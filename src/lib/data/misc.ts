import "server-only";
import { and, desc, eq, isNull, ilike, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, schema } from "@/db";

const org = schema.organizations;

export async function listProducts({ q, region, orgId }: { q?: string; region?: string; orgId?: string }) {
  return db.select({ product: schema.products, supplier: { name: org.name, slug: org.slug, location: org.location } })
    .from(schema.products).innerJoin(org, eq(org.id, schema.products.orgId))
    .where(and(eq(schema.products.active, true), isNull(org.suspendedAt), orgId ? eq(schema.products.orgId, orgId) : undefined, region ? eq(org.location, region) : undefined,
      q ? or(ilike(schema.products.title, `%${q}%`), ilike(schema.products.description, `%${q}%`), ilike(org.name, `%${q}%`)) : undefined))
    .orderBy(desc(schema.products.createdAt)).limit(60);
}

export async function messagesFor(orgId: string) {
  const from = alias(org, "from_org");
  const to = alias(org, "to_org");
  return db.select({ m: schema.messages, from: { id: from.id, name: from.name, slug: from.slug }, to: { id: to.id, name: to.name, slug: to.slug } })
    .from(schema.messages).innerJoin(from, eq(from.id, schema.messages.fromOrgId)).innerJoin(to, eq(to.id, schema.messages.toOrgId))
    .where(or(eq(schema.messages.toOrgId, orgId), eq(schema.messages.fromOrgId, orgId))).orderBy(desc(schema.messages.createdAt)).limit(100);
}

export async function orgChoices(excludeId?: string) {
  const rows = await db.select({ id: org.id, name: org.name, kind: org.kind }).from(org).orderBy(org.name).limit(500);
  return rows.filter((r) => r.id !== excludeId && r.kind !== "individual");
}
