// Request signing between Printopia and Industrial Journal (both directions). The same scheme as Industrial Journal's
// lib/dgl-sign.ts, so one implementation on each side covers DGL and Printopia: keep them in step.
//
//   x-dgl-source:    industrial-journal (requests from IJ) | print (requests from Printopia)
//   x-dgl-timestamp: Unix time in seconds
//   x-dgl-signature: v1=<hex HMAC-SHA256 of "<timestamp>.<METHOD> <path>.<body>" with the shared secret>
import { createHmac, timingSafeEqual } from "node:crypto";

export const PRINT_SOURCE = "print";
export const IJ_SOURCE = "industrial-journal";
export const MAX_SKEW_SECONDS = 300;

export function signature(secret: string, timestamp: string, method: string, path: string, body: string) {
  const mac = createHmac("sha256", Buffer.from(secret, "utf8")).update(`${timestamp}.${method.toUpperCase()} ${path}.${body}`, "utf8").digest("hex");
  return `v1=${mac}`;
}

export function signedHeaders(secret: string, method: string, path: string, body: string, now = Date.now(), source = PRINT_SOURCE) {
  const timestamp = String(Math.floor(now / 1000));
  return { "x-dgl-source": source, "x-dgl-timestamp": timestamp, "x-dgl-signature": signature(secret, timestamp, method, path, body) };
}

export function verify(secret: string, headers: { timestamp: string | null; signature: string | null }, method: string, path: string, body: string, now = Date.now()) {
  if (!secret || secret.length < 32 || !headers.timestamp || !headers.signature) return false;
  const ts = Number(headers.timestamp);
  if (!Number.isInteger(ts) || Math.abs(now / 1000 - ts) > MAX_SKEW_SECONDS) return false;
  const want = Buffer.from(signature(secret, headers.timestamp, method, path, body), "utf8");
  const got = Buffer.from(headers.signature, "utf8");
  return want.length === got.length && timingSafeEqual(want, got);
}
