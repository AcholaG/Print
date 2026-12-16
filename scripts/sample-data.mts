// Fictional sample data for local development and demos. Never run against the production database.
// Sample sign-ins are created only when SAMPLE_PASSWORD is set (10+ characters); their emails end in @sample.print.test.
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema.ts";

if (process.env.NODE_ENV === "production" && process.env.ALLOW_SAMPLE !== "1") throw new Error("Refusing to load sample data in production.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle({ client: pool, schema });
const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
async function hash(pw: string) {
  const salt = randomBytes(16);
  const h = await scrypt(pw.normalize("NFKC"), salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return ["scrypt", 16384, 8, 1, salt.toString("base64url"), h.toString("base64url")].join("$");
}
const day = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

type Kind = "printer" | "supplier" | "corporate" | "individual";
const orgs: { categories: string[]; slug: string; kind: Kind; name: string; location: string; description: string; services: string[]; login?: string }[] = [
  { categories: ["commercial", "packaging", "books", "finishing"], slug: "precision-print-studio", kind: "printer", name: "Precision Print Studio", location: "Nairobi, Kenya", description: "Commercial print, packaging and finishing for growing brands.", services: ["Offset printing", "Packaging", "Book production"], login: "printer" },
  { categories: ["labels", "packaging", "finishing"], slug: "kigali-label-works", kind: "printer", name: "Kigali Label Works", location: "Kigali, Rwanda", description: "Specialist labels, flexible packaging and finishing.", services: ["Labels", "Digital printing", "Lamination"] },
  { categories: ["books", "commercial"], slug: "lakeview-press", kind: "printer", name: "Lakeview Press", location: "Kisumu, Kenya", description: "Books, exercise books and school materials.", services: ["Book printing", "Perfect binding", "Exercise books"] },
  { categories: ["paper", "inks"], slug: "regional-paper-supply", kind: "supplier", name: "Regional Paper Supply", location: "Nairobi, Kenya", description: "Wholesale substrates and consumables for commercial printers.", services: ["Paper", "Kraft board", "Consumables"], login: "supplier" },
  { categories: ["machinery", "technical-services"], slug: "press-equipment-east-africa", kind: "supplier", name: "Press Equipment East Africa", location: "Dar es Salaam, Tanzania", description: "Production equipment and specialist maintenance.", services: ["Machinery", "Spare parts", "Maintenance"] },
  { categories: ["paper", "packaging-materials"], slug: "highland-board-and-paper", kind: "supplier", name: "Highland Board & Paper", location: "Nairobi, Kenya", description: "Coated papers, boards and cut-to-size sheets.", services: ["Coated paper", "Duplex board", "Sheeting"] },
  { categories: [], slug: "eastland-retail-group", kind: "corporate", name: "Eastland Retail Group", location: "Kampala, Uganda", description: "Retail procurement and regional distribution.", services: [], login: "corporate" },
  { categories: [], slug: "sample-author", kind: "individual", name: "Sample Author", location: "Nairobi, Kenya", description: "Independent author publishing a first novel.", services: [], login: "client" },
];

const password = process.env.SAMPLE_PASSWORD;
if (password && password.length < 10) throw new Error("SAMPLE_PASSWORD must be at least 10 characters.");
const ids: Record<string, string> = {};
for (const o of orgs) {
  const [row] = await db.insert(schema.organizations).values({ slug: o.slug, kind: o.kind, name: o.name, location: o.location, description: o.description, services: o.services, categories: o.categories })
    .onConflictDoUpdate({ target: schema.organizations.slug, set: { name: o.name } }).returning({ id: schema.organizations.id });
  ids[o.slug] = row.id;
  if (password && o.login) {
    const email = `${o.login}@sample.print.test`;
    const [u] = await db.insert(schema.users).values({ email, name: `Sample ${o.login}`, passwordHash: await hash(password), emailVerifiedAt: new Date() })
      .onConflictDoNothing().returning({ id: schema.users.id });
    if (u) await db.insert(schema.memberships).values({ orgId: row.id, userId: u.id, role: "owner" }).onConflictDoNothing();
  }
}

const existing = await db.select({ id: schema.opportunities.id }).from(schema.opportunities).limit(1);
if (!existing.length) {
  await db.insert(schema.posts).values([
    { orgId: ids["precision-print-studio"], kind: "portfolio", body: "A new run of premium retail packaging is ready for delivery. We have spare capacity for carton packaging and commercial print this month." },
    { orgId: ids["regional-paper-supply"], kind: "announcement", body: "Coated art paper, kraft boards and duplex boards in stock for wholesale. Message us for specifications." },
    { orgId: ids["kigali-label-works"], kind: "update", body: "Looking for trade printing partners in label and packaging across East Africa." },
  ]);
  const ops = await db.insert(schema.opportunities).values([
    { orgId: ids["sample-author"], kind: "print_job", title: "1,000 A5 paperback books", specifications: "240 pages, black and white interior, full-colour cover, perfect binding. Include proofs and delivery in Nairobi.", quantity: "1,000 copies", location: "Nairobi, Kenya", currency: "KES", budgetMinor: 15_000_000, closesOn: day(20) },
    { orgId: ids["eastland-retail-group"], kind: "tender", title: "Branded retail shopping bags", specifications: "Custom printed paper shopping bags in three sizes. Provide material specifications, production schedule and references.", quantity: "20,000 bags", location: "Kampala, Uganda", currency: "UGX", closesOn: day(30) },
    { orgId: ids["precision-print-studio"], kind: "supply_request", title: "Coated art paper, 150 and 250 gsm", specifications: "Quote both weights. Specify pack sizes, stock on hand and delivery.", quantity: "500 reams", location: "Nairobi, Kenya", currency: "KES", closesOn: day(10) },
    { orgId: ids["kigali-label-works"], kind: "trade_printing", title: "Label production partner", specifications: "Confidential trade production for a label run. Include lead time and finishing capability.", quantity: "50,000 labels", location: "Kigali, Rwanda", currency: "RWF", closesOn: day(25) },
  ]).returning({ id: schema.opportunities.id, kind: schema.opportunities.kind });
  const supply = ops.find((o) => o.kind === "supply_request")!.id;
  const book = ops.find((o) => o.kind === "print_job")!.id;
  await db.insert(schema.bids).values([
    { opportunityId: supply, orgId: ids["regional-paper-supply"], amountMinor: 124_000_000, currency: "KES", leadTimeDays: 3, details: "Both weights in stock. Delivery within Nairobi included." },
    { opportunityId: supply, orgId: ids["highland-board-and-paper"], amountMinor: 131_500_000, currency: "KES", leadTimeDays: 2, details: "Cut to size at no extra charge." },
    { opportunityId: book, orgId: ids["lakeview-press"], amountMinor: 13_800_000, currency: "KES", leadTimeDays: 10, details: "80 gsm bond interior, 250 gsm matt laminated cover." },
  ]);
  // Two finished jobs with fictional reviews, so the reputation display has something to show.
  const done = [
    { buyer: "sample-author", printer: "lakeview-press", title: "Event programmes, 300 copies", amount: 4_500_000, rating: 5, body: "Clear proofs and delivered a day early." },
    { buyer: "eastland-retail-group", printer: "precision-print-studio", title: "Shelf wobblers for a promotion", amount: 18_000_000, rating: 4, body: "Good finish; one carton arrived late." },
  ];
  for (const d of done) {
    const [op] = await db.insert(schema.opportunities).values({ orgId: ids[d.buyer], kind: "print_job", title: d.title, specifications: "Completed sample job.", quantity: "As agreed", location: "Nairobi, Kenya", currency: "KES", closesOn: day(-30), status: "awarded", completedAt: new Date(Date.now() - 10 * 86400000) }).returning({ id: schema.opportunities.id });
    const [bid] = await db.insert(schema.bids).values({ opportunityId: op.id, orgId: ids[d.printer], amountMinor: d.amount, currency: "KES", leadTimeDays: 7, details: "Sample quotation.", status: "awarded" }).returning({ id: schema.bids.id });
    await db.update(schema.opportunities).set({ awardedBidId: bid.id }).where(eq(schema.opportunities.id, op.id));
    await db.insert(schema.reviews).values({ opportunityId: op.id, reviewerOrgId: ids[d.buyer], revieweeOrgId: ids[d.printer], rating: d.rating, body: d.body });
  }
  await db.insert(schema.products).values([
    { orgId: ids["regional-paper-supply"], title: "Coated art paper", category: "Paper & substrates", description: "Wholesale sheets in multiple weights." },
    { orgId: ids["press-equipment-east-africa"], title: "Press maintenance contracts", category: "Technical services", description: "Preventive servicing, spare parts and installation." },
  ]);
}
await pool.end();
console.log(`Sample data loaded${password ? " with sign-ins (@sample.print.test)" : ""}.`);
