import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { sniffImage } from "@/lib/media";

/**
 * Private documents (verification evidence). Stored in the database, never in the public bucket, and served only
 * to Printopia admins through /admin/files/<id>. PDF, JPEG, PNG or WebP, detected from the bytes; 5 MB at most.
 */
export const MAX_DOC_BYTES = 5 * 1024 * 1024;

export function sniffDocument(b: Uint8Array): { ext: string; mime: string } | null {
  if (b.length >= 5 && String.fromCharCode(...b.subarray(0, 5)) === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  const img = sniffImage(b);
  return img ? { ext: img, mime: img === "jpg" ? "image/jpeg" : `image/${img}` } : null;
}

export class DocumentError extends Error {}

export async function storeDocument(orgId: string, file: File) {
  if (file.size > MAX_DOC_BYTES) throw new DocumentError("The document is larger than 5 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffDocument(bytes);
  if (!kind) throw new DocumentError("Upload a PDF, JPEG, PNG or WebP file.");
  const base = file.name.replace(/\.[^.]*$/, "").replace(/[^\w .-]+/g, "_").slice(0, 80) || "document";
  const [row] = await db.insert(schema.privateFiles).values({ orgId, filename: `${base}.${kind.ext}`, mimeType: kind.mime, sizeBytes: bytes.length, bytes: Buffer.from(bytes) }).returning({ id: schema.privateFiles.id });
  return row.id;
}

export async function readDocument(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select().from(schema.privateFiles).where(eq(schema.privateFiles.id, id)).limit(1);
  return row ?? null;
}
