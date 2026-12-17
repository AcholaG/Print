import "server-only";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { fromLabel, fromPrice, pricingSchema, type Pricing } from "./pricing";
import { templateById, TEMPLATES, type Template } from "./templates";

const s = schema.services;
const p = schema.products;
const o = schema.organizations;

export type ServiceRow = { service: typeof s.$inferSelect; template: Template; pricing: Pricing; fromMinor: number | null; fromLabel: string; seller: { id: string; name: string; slug: string; location: string; logoKey: string | null; verifiedAt: Date | null } };

/** A stored service with its template and validated prices; null if the template was retired or the prices are bad. */
function hydrate(row: { service: typeof s.$inferSelect; seller: ServiceRow["seller"] }): ServiceRow | null {
  const template = templateById(row.service.template);
  const pricing = pricingSchema.safeParse(row.service.pricing);
  if (!template || !pricing.success) return null;
  return { ...row, template, pricing: pricing.data, fromMinor: fromPrice(template, pricing.data), fromLabel: fromLabel(template) };
}

const sellerFields = { id: o.id, name: o.name, slug: o.slug, location: o.location, logoKey: o.logoKey, verifiedAt: o.verifiedAt };

/** Active services from active printers. Filter by printer, template or printing category. */
export async function listServices({ orgId, template, category, includeHidden = false, limit = 60 }: { orgId?: string; template?: string; category?: string; includeHidden?: boolean; limit?: number } = {}) {
  const templates = category ? TEMPLATES.filter((t) => t.category === category).map((t) => t.id) : undefined;
  if (templates && !templates.length) return [];
  const rows = await db.select({ service: s, seller: sellerFields }).from(s).innerJoin(o, eq(o.id, s.orgId))
    .where(and(isNull(o.suspendedAt), includeHidden ? undefined : eq(s.active, true), orgId ? eq(s.orgId, orgId) : undefined,
      template ? eq(s.template, template) : undefined, templates ? inArray(s.template, templates) : undefined))
    .orderBy(sql`${o.verifiedAt} is null`, desc(s.createdAt)).limit(limit);
  // Public lists show only services with at least one price.
  return rows.map(hydrate).filter((r): r is ServiceRow => !!r && (includeHidden || r.fromMinor != null));
}

export async function serviceById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select({ service: s, seller: { ...sellerFields, suspendedAt: o.suspendedAt } }).from(s).innerJoin(o, eq(o.id, s.orgId)).where(eq(s.id, id)).limit(1);
  if (!row) return null;
  const h = hydrate(row);
  return h ? { ...h, sellerSuspended: !!row.seller.suspendedAt } : null;
}

/** Store products. Public lists show only active, priced products from active suppliers. */
export async function listStore({ orgId, includeHidden = false, limit = 60 }: { orgId?: string; includeHidden?: boolean; limit?: number } = {}) {
  return db.select({ product: p, seller: sellerFields }).from(p).innerJoin(o, eq(o.id, p.orgId))
    .where(and(isNull(o.suspendedAt), orgId ? eq(p.orgId, orgId) : undefined, includeHidden ? undefined : eq(p.active, true)))
    .orderBy(desc(p.createdAt)).limit(limit);
}

export async function productById(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select({ product: p, seller: { ...sellerFields, kind: o.kind, suspendedAt: o.suspendedAt } }).from(p).innerJoin(o, eq(o.id, p.orgId)).where(eq(p.id, id)).limit(1);
  return row ?? null;
}
