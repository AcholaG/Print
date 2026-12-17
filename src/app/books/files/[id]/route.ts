import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSession } from "@/lib/auth";
import { readOrderFile } from "@/lib/orders/files";

/** A bookshelf file: only for the organization that owns the publication, always downloaded. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  const id = (await params).id;
  if (!s || !/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
  const [row] = await db.select({ f: schema.publicationFiles }).from(schema.publicationFiles)
    .innerJoin(schema.publications, eq(schema.publications.id, schema.publicationFiles.publicationId))
    .where(and(eq(schema.publicationFiles.id, id), eq(schema.publications.orgId, s.org.id))).limit(1);
  const body = row ? await readOrderFile(row.f.storageKey) : null;
  if (!row || !body) return new Response("Not found", { status: 404 });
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
