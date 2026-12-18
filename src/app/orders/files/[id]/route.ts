import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/auth";
import { readOrderFile } from "@/lib/orders/files";

/** An order's design file or proof: only for the buyer, the seller and staff, always downloaded (never shown inline). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  const id = (await params).id;
  if (!s || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db.select({ f: schema.orderFiles, buyer: schema.orders.buyerOrgId, seller: schema.orders.sellerOrgId }).from(schema.orderFiles)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.orderFiles.orderId)).where(eq(schema.orderFiles.id, id)).limit(1);
  if (!row || !(row.buyer === s.org.id || row.seller === s.org.id || s.user.isAdmin)) return new Response("Not found", { status: 404 });
  const body = await readOrderFile(row.f.storageKey);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body as BodyInit, {
    headers: {
      "content-type": "application/octet-stream",
      "content-disposition": `attachment; filename="${row.f.filename.replace(/"/g, "")}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
