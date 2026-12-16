import type { ZodError } from "zod";

export type FormState = { error?: string; errors?: Record<string, string>; values?: Record<string, string> } | undefined;

export function fieldErrors(e: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of e.issues) { const k = String(i.path[0] ?? "form"); out[k] ??= i.message; }
  return out;
}
export function values(form: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "")]));
}
/** Whole currency units typed in a form to integer minor units. */
export function toMinor(v: string) {
  const n = Number(v.replace(/[, ]/g, ""));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null;
}
