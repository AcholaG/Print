// Fictional fixtures for a dedicated local Printopia demo database.
import { createHash } from "node:crypto";
import { copyFile, mkdir } from "node:fs/promises";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

const database = new URL(process.env.DATABASE_URL ?? "postgresql://localhost");
if (process.env.NODE_ENV === "production" || process.env.PRINTOPIA_DEMO !== "1" ||
    !["postgresql:", "postgres:"].includes(database.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(database.hostname) ||
    database.pathname !== "/printopia_demo") {
  throw new Error("Set PRINTOPIA_DEMO=1 and point DATABASE_URL to a dedicated local printopia_demo database.");
}

const password = process.env.SAMPLE_PASSWORD;
if (password && password.length < 10) throw new Error("SAMPLE_PASSWORD must be at least 10 characters.");

// Stable IDs let the seed be retried without duplicating rows or replacing demo activity.
function id(key: string) {
  const hex = createHash("sha256").update(`printopia-demo-v1:${key}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-8${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
const orgId = (slug: string) => id(`org:${slug}`);
const opportunityId = (key: string) => id(`opportunity:${key}`);
const bidId = (op: string, org: string) => id(`bid:${op}:${org}`);
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

const orgs: (Pick<typeof schema.organizations.$inferInsert, "slug" | "kind" | "name" | "location" | "description" | "services" | "categories"> & { login?: string })[] = [
  { slug: "miale-print-studio", kind: "printer", name: "Miale Print Studio", location: "Nairobi, Kenya", categories: ["books", "commercial", "finishing"], services: ["Offset printing", "Perfect binding"], description: "Books, reports and catalogues with physical proofs and short-run finishing.", login: "printer" },
  { slug: "kijani-carton-works", kind: "printer", name: "Kijani Carton Works", location: "Mombasa, Kenya", categories: ["packaging", "labels"], services: ["Food cartons", "Corrugated mailers"], description: "Custom cartons, mailers and printed sleeves for retail and food brands.", login: "packaging" },
  { slug: "pearl-sign-textile", kind: "printer", name: "Pearl Sign & Textile", location: "Kampala, Uganda", categories: ["signage", "textiles", "commercial"], services: ["Roll-up banners", "Screen printing"], description: "Event signage, branded uniforms and short-run promotional printing.", login: "signage" },
  { slug: "kigali-label-works", kind: "printer", name: "Kigali Label Works", location: "Kigali, Rwanda", categories: ["labels", "packaging", "finishing"], services: ["Roll labels", "Water-resistant finishes"], description: "Label production and finishing for cosmetics, beverages and food packaging." },
  { slug: "soko-paper-and-board", kind: "supplier", name: "Soko Paper & Board", location: "Nairobi, Kenya", categories: ["paper", "packaging-materials", "inks"], services: ["Coated art paper", "Kraft board", "Cut-to-size"], description: "Wholesale substrates and press consumables for commercial printers.", login: "supplier" },
  { slug: "harbour-press-parts", kind: "supplier", name: "Harbour Press Parts", location: "Dar es Salaam, Tanzania", categories: ["machinery", "technical-services"], services: ["Spare parts", "Preventive maintenance"], description: "Equipment service, installation and parts for print production teams." },
  { slug: "eastland-retail-group", kind: "corporate", name: "Eastland Retail Group", location: "Kampala, Uganda", description: "Regional retailer sourcing recurring packaging, signage and campaign print.", login: "corporate" },
  { slug: "amina-sample-author", kind: "individual", name: "Amina (Sample Author)", location: "Nairobi, Kenya", description: "Independent author planning a paperback launch.", login: "client" },
];

const posts: { org: string; kind: typeof schema.posts.$inferInsert.kind; body: string; image?: string }[] = [
  { org: "miale-print-studio", kind: "portfolio", body: "A short-run catalogue proof with a matte cover and thread-sewn binding. We can supply a physical proof before the full run.", image: "books" },
  { org: "kijani-carton-works", kind: "portfolio", body: "Three carton styles for a takeaway packaging brief. We check board stiffness and closure fit before sending production proofs.", image: "packaging" },
  { org: "pearl-sign-textile", kind: "portfolio", body: "Roll-up displays and event signage for a trade exhibition. We can provide hardware and replacement prints.", image: "signage" },
  { org: "kigali-label-works", kind: "portfolio", body: "A roll-label sample set. We can quote different adhesives for chilled jars and dry shelf products.", image: "labels" },
  { org: "soko-paper-and-board", kind: "announcement", body: "150 gsm and 250 gsm coated stock are available in full sheets and cut sizes. Include grain direction in your request." },
  { org: "eastland-retail-group", kind: "announcement", body: "We are collecting production schedules and paper specifications for the next retail packaging run. See our open tender for the quantities." },
];

const opportunities: ({ key: string; org: string; days: number } & Pick<typeof schema.opportunities.$inferInsert, "kind" | "title" | "quantity" | "specifications" | "location" | "currency" | "visibility" | "tenderAudience" | "status" | "completedAt">)[] = [
  { key: "boxes", org: "eastland-retail-group", kind: "print_job", title: "2,000 branded takeaway boxes", quantity: "2,000 boxes", location: "Nairobi, Kenya", currency: "KES", days: 14, specifications: "Two sizes, single-colour exterior print on food-grade kraft board. Include a dieline, a physical sample and delivery." },
  { key: "books", org: "amina-sample-author", kind: "print_job", title: "500 A5 paperback books", quantity: "500 copies", location: "Nairobi, Kenya", currency: "KES", days: 21, specifications: "240 black-and-white pages, full-colour matte cover and perfect binding. Quote a physical proof and delivery separately." },
  { key: "bags", org: "eastland-retail-group", kind: "tender", title: "Branded retail shopping bags", quantity: "20,000 bags", location: "Kampala, Uganda", currency: "UGX", days: 28, specifications: "Quote three sizes of printed paper bags. Provide paper weight, handle specification, staged delivery and a sample schedule." },
  { key: "labels", org: "eastland-retail-group", kind: "tender", title: "5,000 waterproof product labels", quantity: "5,000 labels", location: "Mombasa, Kenya", currency: "KES", days: 17, specifications: "Full-colour roll labels for chilled jars. Specify permanent adhesive and winding direction." },
  { key: "invited", org: "eastland-retail-group", kind: "tender", title: "Store display signage pilot", quantity: "30 sets", location: "Kampala, Uganda", currency: "UGX", days: 12, visibility: "invited", specifications: "Quote one proof and sets of counter cards and shelf strips for six shops." },
  { key: "supply-tender", org: "eastland-retail-group", kind: "tender", tenderAudience: "supplier", title: "Quarterly paper and carton board supply", quantity: "600 reams and 200 sheets", location: "Nairobi, Kenya", currency: "KES", days: 18, specifications: "Supply four monthly batches of coated paper and kraft carton board. Include delivery terms and lead time." },
  { key: "paper", org: "miale-print-studio", kind: "supply_request", title: "Coated art paper, 150 and 250 gsm", quantity: "80 reams", location: "Nairobi, Kenya", currency: "KES", days: 9, specifications: "Quote both weights. Include availability, grain direction, pack sizes and delivery." },
  { key: "trade", org: "kijani-carton-works", kind: "trade_printing", title: "Overflow print run for instruction leaflets", quantity: "8,000 leaflets", location: "Mombasa, Kenya", currency: "KES", days: 11, specifications: "Double-sided A6 on 120 gsm stock. Include trimming, packing and your earliest dispatch date." },
  { key: "programme", org: "amina-sample-author", kind: "print_job", title: "Launch event programmes", quantity: "300 copies", location: "Nairobi, Kenya", currency: "KES", days: -30, status: "awarded", completedAt: new Date(Date.now() - 864_000_000), specifications: "Completed sample order for folded event programmes." },
];

const quotations: ({ op: string; org: string } & Pick<typeof schema.bids.$inferInsert, "currency" | "amountMinor" | "regularAmountMinor" | "leadTimeDays" | "details">)[] = [
  { op: "boxes", org: "kijani-carton-works", currency: "KES", amountMinor: 9_750_000, leadTimeDays: 10, details: "Includes a board sample and pre-production proof." },
  { op: "books", org: "miale-print-studio", currency: "KES", amountMinor: 11_200_000, leadTimeDays: 12, details: "Includes one physical proof and delivery in Nairobi." },
  { op: "bags", org: "kijani-carton-works", currency: "UGX", amountMinor: 2_260_000_000, leadTimeDays: 20, details: "Includes two scheduled dispatches to Kampala." },
  { op: "bags", org: "pearl-sign-textile", currency: "UGX", amountMinor: 2_400_000_000, leadTimeDays: 15, details: "Single delivery with production approval before printing." },
  { op: "paper", org: "soko-paper-and-board", currency: "KES", amountMinor: 18_650_000, leadTimeDays: 3, details: "Both weights in stock. Loading and Nairobi delivery included." },
  { op: "supply-tender", org: "soko-paper-and-board", currency: "KES", amountMinor: 66_000_000, regularAmountMinor: 70_000_000, leadTimeDays: 5, details: "Promotional price includes consolidated monthly delivery in Nairobi." },
  { op: "programme", org: "miale-print-studio", currency: "KES", amountMinor: 1_800_000, leadTimeDays: 6, details: "Artwork check, print proof and delivery included." },
];

const products: ({ org: string } & Pick<typeof schema.products.$inferInsert, "title" | "category" | "description" | "offer">)[] = [
  { org: "soko-paper-and-board", title: "Coated art paper sheets", category: "Paper & substrates", description: "Full sheets and cut sizes in 150 gsm or 250 gsm.",
    offer: { currency: "KES", unit: "ream", tiers: [
      { channel: "retail", size: "A4", grade: "150 gsm", minQuantity: 1, unitPriceMinor: 155_000 },
      { channel: "wholesale", size: "A4", grade: "150 gsm", minQuantity: 20, unitPriceMinor: 127_500 },
      { channel: "wholesale", size: "A3", grade: "250 gsm", minQuantity: 40, unitPriceMinor: 239_000 },
    ], delivery: { area: "Nairobi County", terms: "Dispatch in 2 working days.", feeMinor: 55_000 } },
  },
  { org: "soko-paper-and-board", title: "Kraft folding carton board", category: "Packaging materials", description: "Ask for sheet sizes, board weight and a folding sample.",
    offer: { currency: "KES", unit: "sheet", tiers: [], delivery: null,
      services: [
        { type: "branding", name: "", unit: "job", rateMinor: null, terms: "Available for bulk carton orders." },
        { type: "sticker_application", name: "", unit: "square_metre", rateMinor: 35000, terms: "Application to supplied boards." },
      ],
      deliveryOptions: [
        { zone: "within_town", method: "motorbike", area: "Nairobi CBD", feeMinor: 30000, terms: "Small packs only." },
        { zone: "outside_town", method: "lorry", area: "Nairobi to Nakuru", feeMinor: null, terms: "Quote based on load and delivery address." },
      ],
    },
  },
  { org: "harbour-press-parts", title: "Press maintenance service", category: "Technical services", description: "Inspection, servicing and replacement parts for production presses." },
  { org: "miale-print-studio", title: "Short-run book printing and binding", category: "Other", description: "A5 and A4 books with physical proofing, laminated covers and perfect binding." },
];

const loginOrgs = new Set(orgs.filter((org) => org.login).map((org) => org.slug));
const loginId = (slug: string) => password && loginOrgs.has(slug) ? id(`user:${slug}`) : undefined;
const pool = new Pool({ connectionString: database.href });
try {
  await mkdir(".uploads/posts", { recursive: true });
  for (const { image, org } of posts) {
    if (image) await copyFile(`public/print/${image}.webp`, `.uploads/posts/${id(`photo:${org}`)}.webp`);
  }
  const passwordHash = password ? await hashPassword(password) : undefined;
  const db = drizzle({ client: pool, schema });
  await db.transaction(async (tx) => {
    for (const { login, ...org } of orgs) {
      await tx.insert(schema.organizations).values({ ...org, id: orgId(org.slug), slug: `demo-${org.slug}` }).onConflictDoNothing();
      if (login && passwordHash) {
        const userId = id(`user:${org.slug}`);
        await tx.insert(schema.users).values({ id: userId, email: `${login}@sample.print.test`, name: org.name, passwordHash, emailVerifiedAt: new Date(), emailNotifications: false }).onConflictDoNothing();
        await tx.insert(schema.memberships).values({ orgId: orgId(org.slug), userId, role: "owner" }).onConflictDoNothing();
      }
    }
    await tx.insert(schema.posts).values(posts.map(({ org, image, ...post }) => ({
      ...post, id: id(`post:${org}`), orgId: orgId(org),
      authorUserId: loginId(org),
      imageKeys: image ? [`posts/${id(`photo:${org}`)}.webp`] : [],
    }))).onConflictDoNothing();
    const inserted = await tx.insert(schema.opportunities).values(opportunities.map(({ key, org, days, ...op }) => ({
      ...op, id: opportunityId(key), orgId: orgId(org), closesOn: day(days),
      createdBy: loginId(org),
      awardedBidId: key === "programme" ? bidId(key, "miale-print-studio") : undefined,
    }))).onConflictDoNothing().returning({ id: schema.opportunities.id });
    await tx.insert(schema.bids).values(quotations.map(({ org, op, ...bid }) => ({
      ...bid, id: bidId(op, org), orgId: orgId(org), opportunityId: opportunityId(op),
      status: op === "programme" ? "awarded" as const : "submitted" as const,
    }))).onConflictDoNothing();
    if (inserted.some((row) => row.id === opportunityId("programme"))) {
      await tx.insert(schema.reviews).values({ opportunityId: opportunityId("programme"), reviewerOrgId: orgId("amina-sample-author"), revieweeOrgId: orgId("miale-print-studio"), rating: 5, body: "The fold and finish matched the proof. Delivery was on time." });
    }
    await tx.insert(schema.products).values(products.map(({ org, ...product }) => ({ ...product, id: id(`product:${product.title}`), orgId: orgId(org) }))).onConflictDoNothing();
    await tx.insert(schema.shortlists).values({ orgId: orgId("eastland-retail-group"), memberOrgId: orgId("pearl-sign-textile") }).onConflictDoNothing();
    await tx.insert(schema.opportunityInvitations).values({ opportunityId: opportunityId("invited"), orgId: orgId("pearl-sign-textile") }).onConflictDoNothing();
  });
  console.log(`Sample data loaded: ${orgs.length} profiles, ${opportunities.length} opportunities, ${posts.length} posts and ${products.length} listings${password ? " with demo sign-ins" : ""}.`);
} finally {
  await pool.end();
}
