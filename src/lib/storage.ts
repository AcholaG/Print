import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { cloudflare } from "@/lib/cloudflare";

/**
 * Public images (logos, post photos). On Cloudflare: the R2 bucket bound as MEDIA. Elsewhere (local development):
 * the .uploads folder. Either way they are served by app/media/[...key]/route.ts.
 * Private files (verification documents) never go here: they live in the private_files table.
 */
type R2Object = { body: ReadableStream; httpMetadata?: { contentType?: string } };
type Bucket = {
  put(key: string, value: Uint8Array, opts?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
  get(key: string): Promise<R2Object | null>;
  delete(keys: string | string[]): Promise<void>;
};

function bucket(): Bucket | null {
  return ((cloudflare()?.env as unknown as { MEDIA?: Bucket }) ?? {}).MEDIA ?? null;
}

const LOCAL = path.join(process.cwd(), ".uploads");
const localPath = (key: string) => {
  const p = path.join(LOCAL, key);
  if (!p.startsWith(LOCAL + path.sep)) throw new Error("Bad key");
  return p;
};
function localAllowed() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_STORAGE !== "1") throw new Error("No MEDIA bucket is bound.");
}

export async function putObject(key: string, bytes: Uint8Array, contentType: string) {
  const b = bucket();
  if (b) return void (await b.put(key, bytes, { httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" } }));
  localAllowed();
  await mkdir(path.dirname(localPath(key)), { recursive: true });
  await writeFile(localPath(key), bytes);
}

export async function getObject(key: string): Promise<ReadableStream | Uint8Array | null> {
  const b = bucket();
  if (b) return (await b.get(key))?.body ?? null;
  try { return new Uint8Array(await readFile(localPath(key))); } catch { return null; }
}

export async function deleteObjects(keys: string[]) {
  if (!keys.length) return;
  const b = bucket();
  if (b) return void (await b.delete(keys));
  await Promise.all(keys.map((k) => rm(localPath(k), { force: true })));
}
