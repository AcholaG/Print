import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { ijSecret } from "./ij";

/**
 * Signed single-use sign-in links into a manufacturer's linked Printopia portal. IJ asks for one (signed API call) for
 * a signed-in IJ user; the link works once (integration_nonces) and for two minutes.
 */
export const LINK_SECONDS = 120;
const key = () => createHmac("sha256", Buffer.from(ijSecret(), "utf8")).update("print-sign-in-link", "utf8").digest();
const mac = (u: string, o: string, e: string, n: string) => createHmac("sha256", key()).update(`${u}.${o}.${e}.${n}`, "utf8").digest("hex");

export function makeLink(userId: string, orgId: string, now = Date.now()) {
  const e = String(Math.floor(now / 1000) + LINK_SECONDS);
  const n = randomBytes(16).toString("hex");
  return { query: new URLSearchParams({ u: userId, o: orgId, e, n, s: mac(userId, orgId, e, n) }).toString(), expiresAt: new Date(Number(e) * 1000) };
}

export function checkLink(q: URLSearchParams, now = Date.now()) {
  const [u, o, e, n, s] = ["u", "o", "e", "n", "s"].map((k) => q.get(k) ?? "");
  if (!/^[0-9a-f-]{36}$/.test(u) || !/^[0-9a-f-]{36}$/.test(o) || !/^\d+$/.test(e) || !/^[0-9a-f]{32}$/.test(n) || !/^[0-9a-f]{64}$/.test(s)) return null;
  if (Number(e) < now / 1000) return null;
  const want = Buffer.from(mac(u, o, e, n), "utf8");
  const got = Buffer.from(s, "utf8");
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return { userId: u, orgId: o, nonce: n };
}
