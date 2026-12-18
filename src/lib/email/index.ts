import "server-only";

/**
 * Transactional email behind a small adapter (the same one DGL and Industrial Journal use).
 *  - "resend": Resend REST API over fetch; runs on Node and Workers.
 *  - "log":    prints the message to the server log (development only).
 * Selected by EMAIL_DRIVER; defaults to resend when RESEND_API_KEY is set, otherwise log outside production.
 */
export type EmailMessage = { to: string[]; subject: string; html: string; text: string; replyTo?: string };
export class EmailError extends Error {}

export function emailDriver(): "resend" | "log" | null {
  const d = process.env.EMAIL_DRIVER;
  if (d === "resend" || d === "log") return d;
  if (process.env.RESEND_API_KEY) return "resend";
  return process.env.NODE_ENV === "production" ? null : "log";
}

export const defaultFrom = () => process.env.EMAIL_FROM || "Printopia <no-reply@example.com>";

export async function sendEmail(msg: EmailMessage): Promise<{ id: string }> {
  const driver = emailDriver();
  if (!driver) throw new EmailError("Email isn't configured (set RESEND_API_KEY and EMAIL_FROM).");
  if (driver === "log") {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOG_EMAIL !== "1") throw new EmailError("EMAIL_DRIVER=log is for development only.");
    console.log(`[email:log] to=${msg.to.join(",")} subject=${JSON.stringify(msg.subject)}\n${msg.text}`);
    return { id: `log-${Date.now()}` };
  }
  const res = await fetch(`${(process.env.RESEND_API_BASE || "https://api.resend.com").replace(/\/+$/, "")}/emails`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: defaultFrom(), to: msg.to, subject: msg.subject, html: msg.html, text: msg.text, ...(msg.replyTo ? { reply_to: msg.replyTo } : {}) }),
    signal: AbortSignal.timeout(10_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string };
  if (!res.ok || !body.id) throw new EmailError(`Resend rejected the email (${res.status}${body.name ? ` ${body.name}` : ""}): ${body.message ?? "no details"}`);
  return { id: body.id };
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Absolute URL for links in emails. APP_URL must be set in production. */
export function appUrl(path: string) {
  const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${base}${path}`;
}

const BRAND = () => process.env.BRAND_NAME || "Printopia";

/** One simple, accessible layout for every email: heading, paragraphs, optional button, footer. */
export function layout({ heading, lines, button, footer }: { heading: string; lines: string[]; button?: { label: string; url: string }; footer?: string }) {
  const brand = BRAND();
  const foot = footer ?? `You received this because you have an account on ${brand}.`;
  const html = `<!doctype html><html><body style="margin:0;background:#f4f6f9;font-family:Arial,Helvetica,sans-serif;color:#102c50">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:560px;background:#fff;border:1px solid #e3e7ee;border-radius:12px" cellpadding="0" cellspacing="0"><tr><td style="padding:24px">
<p style="margin:0 0 16px;font-weight:800;font-size:20px;color:#1458b5">${escapeHtml(brand)}</p>
<h1 style="margin:0 0 12px;font-size:20px">${escapeHtml(heading)}</h1>
${lines.map((l) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.55">${escapeHtml(l)}</p>`).join("\n")}
${button ? `<p style="margin:20px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:#1458b5;color:#fff;text-decoration:none;font-weight:700;padding:12px 18px;border-radius:8px">${escapeHtml(button.label)}</a></p><p style="margin:0 0 12px;font-size:12px;color:#5b6b80">Or open this link: ${escapeHtml(button.url)}</p>` : ""}
<p style="margin:20px 0 0;font-size:12px;color:#5b6b80">${escapeHtml(foot)}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [brand, "", heading, "", ...lines, ...(button ? ["", `${button.label}: ${button.url}`] : []), "", foot].join("\n");
  return { html, text };
}
