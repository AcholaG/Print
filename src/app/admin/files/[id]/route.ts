import { getSession } from "@/lib/auth";
import { readDocument } from "@/lib/private-files";

/** Verification documents: Printopia staff only, always downloaded (never rendered inline on our origin). */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s?.user.isAdmin) return new Response("Not found", { status: 404 });
  const file = await readDocument((await params).id);
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "content-type": file.mimeType,
      "content-disposition": `attachment; filename="${file.filename.replace(/["\r\n]/g, "_")}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
