import { contentTypeFor, KEY_PATTERN } from "@/lib/media";
import { getObject } from "@/lib/storage";

/** Public images by key. Keys are random and never reused, so responses can be cached for a year. */
export async function GET(_: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join("/");
  if (!KEY_PATTERN.test(key)) return new Response("Not found", { status: 404 });
  const body = await getObject(key);
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body as BodyInit, {
    headers: {
      "content-type": contentTypeFor(key.split(".").pop()!)!,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}
