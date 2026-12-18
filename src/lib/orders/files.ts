import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { cloudflare } from "@/lib/cloudflare";

/**
 * Order files: buyers' artwork and sellers' proofs and sample photos. Private: kept in the FILES R2 bucket (never the
 * public MEDIA bucket) or, in local development, .uploads-private. Served only through /orders/files/<id> to the two
 * organizations on the order and staff, always as a download. The type is detected from the bytes; SVG and HTML are
 * never accepted.
 */
export const MAX_ORDER_FILE_BYTES = 40 * 1024 * 1024;

type Bucket = { put(key: string, value: Uint8Array, opts?: { httpMetadata?: { contentType?: string } }): Promise<unknown>; get(key: string): Promise<{ body: ReadableStream } | null> };
const bucket = () => ((cloudflare()?.env as unknown as { FILES?: Bucket }) ?? {}).FILES ?? null;
const LOCAL = path.join(process.cwd(), ".uploads-private");

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Print files people actually send: PDF (and Illustrator, which is PDF inside), images, Photoshop, EPS, CorelDRAW, ZIP. */
export function sniffPrintFile(b: Uint8Array): { ext: string; mime: string; label: string } | null {
  if (b.length < 12) return null;
  if (ascii(b, 0, 5) === "%PDF-") return { ext: "pdf", mime: "application/pdf", label: "PDF" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg", label: "JPEG" };
  if (b[0] === 0x89 && ascii(b, 1, 4) === "PNG") return { ext: "png", mime: "image/png", label: "PNG" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 12) === "WEBP") return { ext: "webp", mime: "image/webp", label: "WebP" };
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 11) === "CDR") return { ext: "cdr", mime: "application/vnd.corel-draw", label: "CorelDRAW" };
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a && b[3] === 0) || (b[0] === 0x4d && b[1] === 0x4d && b[2] === 0 && b[3] === 0x2a)) return { ext: "tif", mime: "image/tiff", label: "TIFF" };
  if (ascii(b, 0, 4) === "8BPS") return { ext: "psd", mime: "image/vnd.adobe.photoshop", label: "Photoshop" };
  if (ascii(b, 0, 4) === "%!PS" || (b[0] === 0xc5 && b[1] === 0xd0 && b[2] === 0xd3 && b[3] === 0xc6)) return { ext: "eps", mime: "application/postscript", label: "EPS" };
  if (b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04) {
    // ZIP, and formats built on it: newer CorelDRAW files (.cdr) are ZIP containers too.
    return { ext: "zip", mime: "application/zip", label: "ZIP" };
  }
  return null;
}

export class OrderFileError extends Error {}

export async function storeOrderFile(orderId: string, file: File) {
  if (!file.size) throw new OrderFileError("The file is empty.");
  if (file.size > MAX_ORDER_FILE_BYTES) throw new OrderFileError("Files can be up to 40 MB. For larger artwork, upload a ZIP or share a link in the notes.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffPrintFile(bytes);
  if (!kind) throw new OrderFileError("Upload a PDF, AI, JPEG, PNG, WebP, TIFF, PSD, EPS, CorelDRAW or ZIP file.");
  const base = file.name.replace(/\.[^.]*$/, "").replace(/[^\w .-]+/g, "_").slice(0, 80) || "file";
  const ext = kind.ext === "zip" && /\.cdr$/i.test(file.name) ? "cdr" : kind.ext === "pdf" && /\.ai$/i.test(file.name) ? "ai" : kind.ext;
  const key = `orders/${orderId}/${randomUUID()}.${ext}`;
  const b = bucket();
  if (b) await b.put(key, bytes, { httpMetadata: { contentType: kind.mime } });
  else {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_STORAGE !== "1") throw new Error("No FILES bucket is bound.");
    await mkdir(path.join(LOCAL, "orders", orderId), { recursive: true });
    await writeFile(path.join(LOCAL, key), bytes);
  }
  return { key, filename: `${base}.${ext}`, mime: kind.mime, size: bytes.length };
}

export async function readOrderFile(key: string): Promise<ReadableStream | Uint8Array | null> {
  if (!/^orders\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z]{2,4}$/.test(key)) return null;
  const b = bucket();
  if (b) return (await b.get(key))?.body ?? null;
  try { return new Uint8Array(await readFile(path.join(LOCAL, key))); } catch { return null; }
}
