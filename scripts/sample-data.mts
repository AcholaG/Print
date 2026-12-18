// Fictional fixtures for a dedicated local Printopia demo database.
import type { ProductOffer } from "../src/lib/catalogue.ts";
import { createHash } from "node:crypto";
import { copyFile, mkdir } from "node:fs/promises";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/db/schema.ts";
import { hashPassword } from "../src/lib/auth/password.ts";

const database = new URL(process.env.DATABASE_URL ?? "postgresql://localhost");
// Only ever a database named printopia_demo: locally, or (DEMO_REMOTE=1) the hosted demo database on Neon. The live
// database is never named that, so the seed can't reach it.
const remote = process.env.DEMO_REMOTE === "1";
const hostOk = remote ? database.hostname.endsWith(".neon.tech") : ["localhost", "127.0.0.1", "[::1]"].includes(database.hostname);
if (process.env.NODE_ENV === "production" || process.env.PRINTOPIA_DEMO !== "1" ||
    !["postgresql:", "postgres:"].includes(database.protocol) || !hostOk ||
    database.pathname !== "/printopia_demo") {
  throw new Error("Set PRINTOPIA_DEMO=1 and point DATABASE_URL to a dedicated printopia_demo database (local, or on Neon with DEMO_REMOTE=1).");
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
  { slug: "amina-sample-author", kind: "individual", name: "Amina (Sample Client)", location: "Nairobi, Kenya", description: "Small publisher printing paperbacks and booklets in short runs.", login: "client" },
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

const quotations: { op: string; org: string; currency: string; amountMinor: number; regularAmountMinor?: number; leadTimeDays: number; details: string }[] = [
  { op: "supply-tender", org: "soko-paper-and-board", currency: "KES", amountMinor: 66_000_000, regularAmountMinor: 70_000_000, leadTimeDays: 5, details: "Promotional price includes consolidated monthly delivery in Nairobi." },
  { op: "boxes", org: "kijani-carton-works", currency: "KES", amountMinor: 9_750_000, leadTimeDays: 10, details: "Includes a board sample and pre-production proof." },
  { op: "books", org: "miale-print-studio", currency: "KES", amountMinor: 11_200_000, leadTimeDays: 12, details: "Includes one physical proof and delivery in Nairobi." },
  { op: "bags", org: "kijani-carton-works", currency: "UGX", amountMinor: 2_260_000_000, leadTimeDays: 20, details: "Includes two scheduled dispatches to Kampala." },
  { op: "bags", org: "pearl-sign-textile", currency: "UGX", amountMinor: 2_400_000_000, leadTimeDays: 15, details: "Single delivery with production approval before printing." },
  { op: "paper", org: "soko-paper-and-board", currency: "KES", amountMinor: 18_650_000, leadTimeDays: 3, details: "Both weights in stock. Loading and Nairobi delivery included." },
  { op: "programme", org: "miale-print-studio", currency: "KES", amountMinor: 1_800_000, leadTimeDays: 6, details: "Artwork check, print proof and delivery included." },
];

// Store products. Prices are fictional demo values in KES cents.
const products: { org: string; title: string; category: string; description: string; priceMinor?: number; unitLabel?: string; stock?: number; minQty?: number; offer?: ProductOffer }[] = [
  { org: "soko-paper-and-board", title: "Coated art paper sheets", category: "Paper & substrates", description: "Full sheets and cut sizes in 150 gsm or 250 gsm. Wholesale prices from 50 reams.", priceMinor: 1_100_000, unitLabel: "ream", stock: 400, minQty: 1,
    offer: { tiers: [
      { channel: "retail", size: "SRA3", grade: "150 gsm", minQuantity: 1, unitPriceMinor: 1_250_000 },
      { channel: "wholesale", size: "SRA3", grade: "150 gsm", minQuantity: 50, unitPriceMinor: 1_100_000 },
      { channel: "retail", size: "SRA3", grade: "250 gsm", minQuantity: 1, unitPriceMinor: 1_650_000 },
      { channel: "wholesale", size: "SRA3", grade: "250 gsm", minQuantity: 50, unitPriceMinor: 1_480_000 },
    ] } },
  { org: "soko-paper-and-board", title: "Kraft folding carton board", category: "Packaging materials", description: "Ask for sheet sizes, board weight and a folding sample.", priceMinor: 450_000, unitLabel: "pack of 100", stock: 60 },
  { org: "harbour-press-parts", title: "Press maintenance service", category: "Technical services", description: "Inspection, servicing and replacement parts for production presses.", priceMinor: 1_800_000, unitLabel: "visit" },
  { org: "miale-print-studio", title: "Short-run book printing and binding", category: "Other", description: "A5 and A4 books with physical proofing, laminated covers and perfect binding." },
];

// Printers' priced services on the shared templates (lib/catalog/templates.ts). Fictional demo prices in KES cents.
const services: { key: string; org: string; template: string; title: string; description: string; pricing: Record<string, unknown>; leadTimeDays: number; designFeeMinor: number | null; sampleFeeMinor: number | null }[] = [
  { key: "miale-flyers", org: "miale-print-studio", template: "flyers", title: "Flyers", description: "Full-colour flyers with a free PDF proof.", leadTimeDays: 2, designFeeMinor: 150_000, sampleFeeMinor: 0,
    pricing: { variants: { "size=a6-size|printed-sides=single-sided": 1_200, "size=a6-size|printed-sides=double-sided": 1_600, "size=a5-size|printed-sides=single-sided": 2_000, "size=a5-size|printed-sides=double-sided": 2_600, "size=a4-size|printed-sides=single-sided": 3_500, "size=a4-size|printed-sides=double-sided": 4_500 },
      addons: { "paper:art-paper-130-gsm": 0, "paper:art-paper-150-gsm": 200, "paper:art-paper-170-gsm": 400, "paper:art-paper-200-gsm": 600 },
      runs: [{ qty: 100, prices: { "size=a5-size|printed-sides=single-sided": 180_000, "size=a4-size|printed-sides=single-sided": 320_000 } }, { qty: 500, prices: { "size=a5-size|printed-sides=single-sided": 800_000, "size=a4-size|printed-sides=single-sided": 1_350_000 } }],
      minQty: 50, maxQty: 5000 } },
  { key: "miale-books", org: "miale-print-studio", template: "books", title: "Book printing", description: "Short-run books with a physical proof before the run.", leadTimeDays: 7, designFeeMinor: 500_000, sampleFeeMinor: 150_000,
    pricing: { base: 5_000, pages: { "size:a5-size": { bw: 200, colour: 1_000 }, "size:a4-size": { bw: 400, colour: 1_800 }, "inner-paper:bond-paper-80-gsm": { bw: 100, colour: 100 }, "inner-paper:art-paper": { bw: 300, colour: 300 } },
      addons: { "cover-finish:no-lamination": 0, "cover-finish:matt-lamination": 3_000, "cover-finish:gloss-lamination": 3_000, "binding:saddle-stitch-staples": 2_000, "binding:perfect-binding": 8_000 }, tiers: [{ minQty: 50, discountBps: 500 }, { minQty: 200, discountBps: 1000 }], minQty: 1 } },
  { key: "kijani-books", org: "kijani-carton-works", template: "books", title: "Books and manuals", description: "Paperback books, manuals and reports, printed in Mombasa.", leadTimeDays: 10, designFeeMinor: null, sampleFeeMinor: 0,
    pricing: { base: 8_000, pages: { "size:a5-size": { bw: 180, colour: 900 }, "size:trade-6-9-in": { bw: 220, colour: 1_100 }, "size:a4-size": { bw: 350, colour: 1_600 }, "inner-paper:bond-paper-80-gsm": { bw: 80, colour: 80 }, "inner-paper:cream-book-paper-70-gsm": { bw: 120, colour: 120 } },
      addons: { "cover:art-card-300-gsm": 2_000, "cover:art-card-350-gsm": 3_000, "cover-finish:no-lamination": 0, "cover-finish:matt-lamination": 2_500, "binding:perfect-binding": 6_000, "binding:sewn-and-perfect-bound": 12_000 }, tiers: [{ minQty: 100, discountBps: 800 }], minQty: 20 } },
  { key: "miale-magazines", org: "miale-print-studio", template: "booklets", title: "Magazines and booklets", description: "Full-colour magazines and booklets, stapled or perfect bound.", leadTimeDays: 5, designFeeMinor: 800_000, sampleFeeMinor: 100_000,
    pricing: { pages: { "size:a5-size": { bw: null, colour: 900 }, "size:a4-size": { bw: null, colour: 1_600 }, "inner-paper:art-paper-130-gsm": { bw: 0, colour: 0 }, "inner-paper:art-paper-150-gsm": { bw: 100, colour: 100 } },
      addons: { "cover:self-cover-same-as-inside": 0, "cover:art-card-300-gsm": 4_000, "cover-finish:no-lamination": 0, "cover-finish:gloss-lamination": 3_000, "binding:saddle-stitch-staples": 1_500 }, tiers: [{ minQty: 100, discountBps: 700 }], minQty: 10 } },
  { key: "pearl-banners", org: "pearl-sign-textile", template: "banners", title: "Event banners", description: "Banners printed to your size; eyelets and hemming available.", leadTimeDays: 2, designFeeMinor: 200_000, sampleFeeMinor: null,
    pricing: { variants: { "material=flex-banner": 60_000, "material=satin-banner": 90_000, "material=backlit-banner": 120_000 }, addons: { "finishing:no-finishing": 0, "finishing:eyelets": 15_000, "finishing:pole-pockets": 30_000, "installation:no-installation": 0, "installation:hanging-and-installation": 25_000 }, minQty: 1, maxQty: 20 } },
  { key: "pearl-pasting", org: "pearl-sign-textile", template: "sticker-pasting", title: "Sticker pasting", description: "Our team pastes stickers and vinyl on walls, glass and vehicles in Kampala.", leadTimeDays: 1, designFeeMinor: null, sampleFeeMinor: null,
    pricing: { variants: { "surface=wall": 40_000, "surface=glass-or-window": 50_000, "surface=vehicle-body": 70_000 }, addons: { "old-graphics:nothing-to-remove": 0, "old-graphics:remove-old-graphics-first": 20_000 }, minQty: 1 } },
  { key: "pearl-tshirts", org: "pearl-sign-textile", template: "tshirts", title: "Branded T-shirts", description: "Cotton T-shirts, screen or digital print.", leadTimeDays: 5, designFeeMinor: 100_000, sampleFeeMinor: 0,
    pricing: { variants: { "print=text-or-one-colour|print-position=front": 65_000, "print=full-colour-image|print-position=front": 85_000, "print=full-colour-image|print-position=front-and-back": 120_000 },
      choices: { "colour:white": true, "colour:black": true, "colour:red": true, "colour:royal-blue": true }, addons: { "sizes:s": 0, "sizes:m": 0, "sizes:l": 0, "sizes:xl": 5_000, "sizes:xxl": 10_000 }, tiers: [{ minQty: 50, discountBps: 500 }], minQty: 10 } },
  { key: "kijani-boxes", org: "kijani-carton-works", template: "boxes", title: "Printed product boxes", description: "Tuck-end boxes made to your measurements.", leadTimeDays: 10, designFeeMinor: 300_000, sampleFeeMinor: 200_000,
    pricing: { variants: { "board=art-card-300-gsm": 180_000, "board=kraft-board": 200_000 }, addons: { "finishing:standard": 0, "finishing:lamination": 1_500 }, tiers: [{ minQty: 1000, discountBps: 1000 }], minQty: 100 } },
];

const loginOrgs = new Set(orgs.filter((org) => org.login).map((org) => org.slug));
const loginId = (slug: string) => password && loginOrgs.has(slug) ? id(`user:${slug}`) : undefined;
// Remote: Neon's WebSocket driver (transactions over HTTPS, for networks where port 5432 is blocked).
const pool = remote ? new (await import("@neondatabase/serverless")).Pool({ connectionString: database.href }) : new Pool({ connectionString: database.href });
try {
  await mkdir(".uploads/posts", { recursive: true });
  for (const { image, org } of posts) {
    if (image) await copyFile(`public/print/${image}.webp`, `.uploads/posts/${id(`photo:${org}`)}.webp`);
  }
  const passwordHash = password ? await hashPassword(password) : undefined;
  const db = remote
    ? (await import("drizzle-orm/neon-serverless")).drizzle({ client: pool as import("@neondatabase/serverless").Pool, schema }) as unknown as ReturnType<typeof drizzle<typeof schema>>
    : drizzle({ client: pool as Pool, schema });
  await db.transaction(async (tx) => {
    for (const { login, ...org } of orgs) {
      await tx.insert(schema.organizations).values({ ...org, id: orgId(org.slug), slug: `demo-${org.slug}` })
        .onConflictDoUpdate({ target: schema.organizations.id, set: { name: org.name, description: org.description } });
      if (login && passwordHash) {
        const userId = id(`user:${org.slug}`);
        await tx.insert(schema.users).values({ id: userId, email: `${login}@sample.print.test`, name: org.name, passwordHash, emailVerifiedAt: new Date(), emailNotifications: false })
          .onConflictDoUpdate({ target: schema.users.id, set: { name: org.name } });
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
    for (const { org, ...product } of products) {
      const store = { priceMinor: product.priceMinor ?? null, unitLabel: product.unitLabel ?? "piece", stock: product.stock ?? null, minQty: product.minQty ?? 1, offer: product.offer ?? null };
      await tx.insert(schema.products).values({ ...product, ...store, id: id(`product:${product.title}`), orgId: orgId(org) })
        .onConflictDoUpdate({ target: schema.products.id, set: store });
    }
    await tx.insert(schema.services).values(services.map(({ key, org, ...svc }) => ({ ...svc, id: id(`service:${key}`), orgId: orgId(org) })))
      .onConflictDoUpdate({ target: schema.services.id, set: { pricing: sql`excluded.pricing` } });
    // Pearl asks for a 50% deposit; the others take full payment when ordering.
    await tx.insert(schema.sellerSettings).values({ orgId: orgId("pearl-sign-textile"), depositBps: 5000 }).onConflictDoNothing();
    // Delivery options (fictional fees in cents): flat fees are added to orders; empty fee = agreed per order.
    const delivery: Record<string, unknown[]> = {
      "miale-print-studio": [
        { id: "cbdwalk", zone: "within_town", method: "walking", area: "Nairobi CBD", feeMinor: 20_000, terms: "Same day if ready by 3 pm" },
        { id: "nbiboda", zone: "within_town", method: "motorbike", area: "Nairobi (Westlands, Kilimani, Upper Hill, Industrial Area)", feeMinor: 45_000, terms: "Parcels up to 20 kg" },
        { id: "upcountry", zone: "outside_town", method: "courier", area: "Major towns in Kenya", feeMinor: null, terms: "Courier cost agreed per order; 1–2 days" },
      ],
      "soko-paper-and-board": [
        { id: "pickup", zone: "within_town", method: "pickup", area: "Nairobi and Athi River", feeMinor: 250_000, terms: "Up to 1 tonne" },
        { id: "lorry", zone: "outside_town", method: "lorry", area: "Nairobi to Nakuru, Eldoret and Mombasa", feeMinor: null, terms: "Quoted by load and distance" },
      ],
    };
    // A Print on Demand item for the sample client (no files: the demo shows the upload step).
    await tx.insert(schema.publications).values({ id: id("publication:market-days"), orgId: orgId("amina-sample-author"), template: "books", title: "Market Days", contributors: "Amina Sample Press", edition: "Version 1",
      description: "Fictional demo item.", spec: { choices: { size: "a5-size", "inner-paper": "bond-paper-80-gsm", cover: "art-card-300-gsm", "cover-finish": "matt-lamination", binding: "perfect-binding", orientation: "portrait" }, pages: 180, colour: "bw", colourPages: null } }).onConflictDoUpdate({ target: schema.publications.id, set: { contributors: "Amina Sample Press", edition: "Version 1", subtitle: "", isbn: null, description: "Fictional demo item." } });
    for (const [org, deliveryOptions] of Object.entries(delivery))
      await tx.insert(schema.sellerSettings).values({ orgId: orgId(org), deliveryOptions }).onConflictDoUpdate({ target: schema.sellerSettings.orgId, set: { deliveryOptions } });
    await tx.insert(schema.shortlists).values({ orgId: orgId("eastland-retail-group"), memberOrgId: orgId("pearl-sign-textile") }).onConflictDoNothing();
    await tx.insert(schema.opportunityInvitations).values({ opportunityId: opportunityId("invited"), orgId: orgId("pearl-sign-textile") }).onConflictDoNothing();
  });
  // Hosted demo: post photos go in the demo Worker's R2 bucket under these keys (see README).
  if (remote) console.log(`Photo keys:\n${posts.filter((p) => p.image).map((p) => `posts/${id(`photo:${p.org}`)}.webp <- public/print/${p.image}.webp`).join("\n")}`);
  console.log(`Sample data loaded: ${orgs.length} profiles, ${opportunities.length} opportunities, ${services.length} priced services, ${posts.length} posts and ${products.length} listings${password ? " with demo sign-ins" : ""}.`);
} finally {
  await pool.end();
}
