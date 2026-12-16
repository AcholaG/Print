import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { createSession } from "@/lib/auth/session";
import { appUrl } from "@/lib/email";
import { ijEnabled } from "@/lib/integrations/ij";
import { checkLink } from "@/lib/integrations/sso";

export const dynamic = "force-dynamic";

/** Opens a signed single-use link from Industrial Journal and lands the user in their Printopia procurement portal. */
export async function GET(req: Request) {
  const link = ijEnabled() ? checkLink(new URL(req.url).searchParams) : null;
  if (!link) return NextResponse.redirect(appUrl("/sign-in?link=expired"), 303);
  // Single use: the nonce can be stored once.
  const fresh = await db.insert(schema.integrationNonces).values({ nonce: `sso:${link.nonce}` }).onConflictDoNothing().returning();
  if (!fresh.length) return NextResponse.redirect(appUrl("/sign-in?link=expired"), 303);
  const [m] = await db.select({ x: schema.memberships.userId }).from(schema.memberships)
    .where(and(eq(schema.memberships.userId, link.userId), eq(schema.memberships.orgId, link.orgId))).limit(1);
  if (!m) return NextResponse.redirect(appUrl("/sign-in?link=expired"), 303);
  await createSession(link.userId);
  return NextResponse.redirect(appUrl("/workspace/requests"), 303);
}
