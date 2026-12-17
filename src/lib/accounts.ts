// What each account type is and may do. The server actions enforce these; the pages only reflect them.
export type OrgKind = "printer" | "supplier" | "corporate" | "individual";
export type OpportunityKind = "print_job" | "tender" | "trade_printing" | "supply_request";
export type TenderAudience = "printer" | "supplier";

export const ACCOUNT: Record<OrgKind, { label: string; plural: string; short: string; portal: string; blurb: string }> = {
  printer: { label: "Printing business", plural: "Printing businesses", short: "Printer", portal: "Business workspace", blurb: "Show your work, quote for print jobs and tenders, subcontract, and source supplies." },
  supplier: { label: "Supplier", plural: "Suppliers", short: "Supplier", portal: "Supplier workspace", blurb: "List paper, inks, machinery and services, and bid on supply requests and tenders." },
  corporate: { label: "Corporate client", plural: "Corporate clients", short: "Corporate", portal: "Procurement workspace", blurb: "Companies and institutions: post tenders and print jobs, compare bids and award." },
  individual: { label: "Individual client", plural: "Individual clients", short: "Client", portal: "My print jobs", blurb: "Post a print job, get quotations from printers, then rate the printer when the job is done." },
};

export const OPPORTUNITY: Record<OpportunityKind, { label: string; plural: string; path: string; param: string; bidders: OrgKind; bidLabel: string }> = {
  print_job: { label: "Print job", plural: "Print jobs", path: "/jobs", param: "job", bidders: "printer", bidLabel: "quotation" },
  tender: { label: "Tender", plural: "Tenders", path: "/tenders", param: "tender", bidders: "printer", bidLabel: "bid" },
  trade_printing: { label: "Trade printing", plural: "Trade printing", path: "/trade", param: "trade", bidders: "printer", bidLabel: "quotation" },
  supply_request: { label: "Supply request", plural: "Supply requests", path: "/suppliers", param: "supply", bidders: "supplier", bidLabel: "quotation" },
};
export const opportunityKinds = Object.keys(OPPORTUNITY) as OpportunityKind[];
export const kindFromParam = (p: string | undefined) => opportunityKinds.find((k) => OPPORTUNITY[k].param === p);

/** What each account type may post. Clients post work; printers subcontract and buy supplies. */
export const CAN_POST: Record<OrgKind, OpportunityKind[]> = {
  individual: ["print_job"],
  corporate: ["tender", "print_job"],
  printer: ["trade_printing", "supply_request"],
  supplier: [],
};
export const canPost = (org: OrgKind, kind: OpportunityKind) => CAN_POST[org].includes(kind);
/** Who may quote: printers on jobs and trade printing, suppliers on supply requests; a tender says which (printers by default). */
export const eligibleBidder = (kind: OpportunityKind, tenderAudience: TenderAudience = "printer") => (kind === "tender" ? tenderAudience : OPPORTUNITY[kind].bidders);
export const canBid = (org: OrgKind, kind: OpportunityKind, tenderAudience?: TenderAudience) => eligibleBidder(kind, tenderAudience) === org;
/** The opportunity kinds an account type can bid on (tenders for its own audience). */
export const bidKindsFor = (org: OrgKind) => opportunityKinds.filter((kind) => canBid(org, kind, org === "supplier" ? "supplier" : "printer"));
/** Feed posts are for businesses; individual clients like and comment. */
export const canPublish = (org: OrgKind) => org !== "individual";
export const hasListings = (org: OrgKind) => org === "printer" || org === "supplier";
export const isBusiness = (org: OrgKind) => org === "printer" || org === "supplier";

export const regions = ["Nairobi, Kenya", "Mombasa, Kenya", "Kisumu, Kenya", "Nakuru, Kenya", "Eldoret, Kenya", "Kampala, Uganda", "Dar es Salaam, Tanzania", "Arusha, Tanzania", "Kigali, Rwanda", "Addis Ababa, Ethiopia", "Juba, South Sudan"];
export const currencies = ["KES", "UGX", "TZS", "RWF", "ETB", "SSP", "USD"];
export const productCategories = ["Paper & substrates", "Packaging materials", "Inks & consumables", "Machinery", "Technical services", "Branding & installation", "Delivery & courier", "Other"];
export const POST_KINDS = { update: "Update", portfolio: "Portfolio", announcement: "Announcement" } as const;
export type PostKind = keyof typeof POST_KINDS;
