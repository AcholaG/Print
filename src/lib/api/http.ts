import "server-only";
import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { getSession, type Session } from "@/lib/auth";
import { gateWrite } from "@/lib/gate";
import { BillingError } from "@/lib/billing/paystack";
import { PriceError } from "@/lib/catalog/pricing";
import { UserError } from "@/lib/errors";
import { ImageError } from "@/lib/media";
import { OrderFileError } from "@/lib/orders/files";
import { OrderError } from "@/lib/orders/orders";
import { TERMS_VERSION } from "@/lib/legal";

// The Printopia app's JSON API (/api/v1). The app signs in for a bearer token (lib/auth/session.ts) and every handler
// reuses the same lib functions and permission checks as the website. Errors are { error: { code, message, fields? } }.

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) { super(message); }
}
export const notFound = (what = "That") => new ApiError(404, "not_found", `${what} wasn’t found.`);

type Ctx<P> = { params: Promise<P> };

/** Wrap a route handler: JSON in and out, consistent errors, no caching. */
export function route<P = Record<string, never>>(handler: (req: Request, params: P) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      const out = await handler(req, await ctx.params);
      if (out instanceof Response) return out;
      return NextResponse.json(out ?? { ok: true }, { headers: { "cache-control": "no-store" } });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: { code: e.code, message: e.message, ...(e.fields ? { fields: e.fields } : {}) } }, { status: e.status, headers: { "cache-control": "no-store" } });
      if (e instanceof UserError) return NextResponse.json({ error: { code: e.status === 404 ? "not_found" : e.status === 409 ? "conflict" : "invalid", message: e.message, ...(e.fields ? { fields: e.fields } : {}) } }, { status: e.status, headers: { "cache-control": "no-store" } });
      if (e instanceof OrderError || e instanceof OrderFileError || e instanceof PriceError || e instanceof ImageError) return NextResponse.json({ error: { code: "invalid", message: e.message } }, { status: 422 });
      if (e instanceof BillingError) return NextResponse.json({ error: { code: "payment_unavailable", message: e.message } }, { status: 409 });
      if (e instanceof ZodError) {
        const fields = Object.fromEntries(e.issues.map((i) => [i.path.join(".") || "body", i.message]));
        return NextResponse.json({ error: { code: "invalid", message: "Check the highlighted fields.", fields } }, { status: 422 });
      }
      console.error("[api]", req.method, new URL(req.url).pathname, e instanceof Error ? e.message : e);
      return NextResponse.json({ error: { code: "server_error", message: "Something went wrong. Try again." } }, { status: 500 });
    }
  };
}

/** The signed-in session. `pending` allows accounts that must still change the password or accept the terms. */
export async function apiSession(opts: { pending?: boolean } = {}): Promise<Session> {
  const s = await getSession();
  if (!s) throw new ApiError(401, "unauthenticated", "Sign in again.");
  if (!opts.pending) {
    if (s.user.mustChangePassword) throw new ApiError(403, "password_change_required", "Choose a new password first.");
    if (s.user.termsVersion !== TERMS_VERSION) throw new ApiError(403, "terms_required", "Accept the current Terms of use and Privacy policy first.");
  }
  return s;
}

/** A session allowed to change things (not suspended, email confirmed where required). */
export async function apiWriter(): Promise<Session> {
  const s = await apiSession();
  const blocked = gateWrite(s);
  if (blocked) throw new ApiError(403, "blocked", blocked);
  return s;
}

export async function readJson<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try { raw = await req.json(); } catch { throw new ApiError(400, "bad_json", "Send a JSON body."); }
  return schema.parse(raw);
}

export const uuidParam = (id: string, what?: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound(what);
  return id;
};

/**
 * A body sent either as JSON, or as multipart/form-data with the JSON in a field named "data" plus file fields
 * (the app uses multipart when it attaches files).
 */
export async function readJsonOrForm<T extends z.ZodType>(req: Request, schema: T): Promise<{ data: z.infer<T>; form: FormData | null }> {
  if ((req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    let form: FormData;
    try { form = await req.formData(); } catch { throw new ApiError(400, "bad_form", "Send the form again."); }
    let raw: unknown = {};
    try { raw = JSON.parse(String(form.get("data") ?? "{}")); } catch { throw new ApiError(400, "bad_json", "The data field must be JSON."); }
    return { data: schema.parse(raw), form };
  }
  return { data: await readJson(req, schema), form: null };
}
