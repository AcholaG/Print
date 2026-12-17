import "server-only";
import { randomUUID } from "node:crypto";
import { deleteObjects, putObject } from "@/lib/storage";

/**
 * Image uploads. The type is detected from the bytes, never from the file name or the browser's claim.
 * Only JPEG, PNG and WebP are accepted; SVG and everything else are refused (SVG can carry script).
 */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
export type ImageExt = keyof typeof TYPES;
export const contentTypeFor = (ext: string) => (TYPES as Record<string, string>)[ext] ?? null;

export function sniffImage(b: Uint8Array): ImageExt | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 8 && [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v)) return "png";
  if (b.length >= 12 && String.fromCharCode(...b.subarray(0, 4)) === "RIFF" && String.fromCharCode(...b.subarray(8, 12)) === "WEBP") return "webp";
  return null;
}

export type Folder = "logos" | "posts" | "products";
/** Keys look like logos/<uuid>.png: random, so they can be cached forever and can't be guessed. */
export const KEY_PATTERN = /^(logos|posts|products)\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

export class ImageError extends Error {}

/** Files from a form field, ignoring the empty entry browsers send when nothing is chosen. */
export function filesFrom(form: FormData, name: string) {
  return form.getAll(name).filter((f): f is File => typeof f === "object" && "arrayBuffer" in f && f.size > 0);
}

export async function saveImage(file: File, folder: Folder) {
  if (file.size > MAX_IMAGE_BYTES) throw new ImageError(`“${file.name}” is larger than 4 MB.`);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniffImage(bytes);
  if (!ext) throw new ImageError(`“${file.name}” isn't a JPEG, PNG or WebP image.`);
  const key = `${folder}/${randomUUID()}.${ext}`;
  await putObject(key, bytes, TYPES[ext]);
  return key;
}

/** Save several images; if any fails, remove the ones already saved. */
export async function saveImages(files: File[], folder: Folder) {
  const keys: string[] = [];
  try {
    for (const f of files) keys.push(await saveImage(f, folder));
    return keys;
  } catch (e) {
    await deleteObjects(keys).catch(() => undefined);
    throw e;
  }
}

export const removeImages = (keys: (string | null | undefined)[]) => deleteObjects(keys.filter((k): k is string => !!k && KEY_PATTERN.test(k))).catch((e) => console.error("[media] delete", e));
