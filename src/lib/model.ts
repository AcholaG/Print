export type Role = "Buyer" | "Printer" | "Supplier" | "Institution" | "Creative";
export type OpportunityKind = "Print job" | "Tender" | "Supply request" | "Trade printing";
export type OpportunityStatus = "Open" | "Closed" | "Awarded";
export type BidStatus = "Submitted" | "Awarded" | "Not selected";
export type PostKind = "Update" | "Portfolio" | "Announcement";

export type Company = { id: string; name: string; role: Role; location: string; description: string; services: string[] };
export type Post = { id: string; authorId: string; author: string; role: Role; location: string; body: string; kind: PostKind; likes: number; comments: string[]; time: string };
export type Opportunity = {
  id: string; title: string; kind: OpportunityKind; ownerId: string; buyer: string; location: string; specifications: string;
  quantity: string; deadline: string; budget: number | null; currency: string; status: OpportunityStatus; awardedBidId?: string;
};
/** A quotation. Private: only the bidder and the buyer who owns the opportunity may see it. */
export type Bid = { id: string; opportunityId: string; bidderId: string; bidder: string; price: number; currency: string; leadTimeDays: number; details: string; status: BidStatus };
export type Product = { id: string; supplierId: string; supplier: string; title: string; category: string; location: string; description: string };
export type Message = { id: string; recipient: string; body: string };
export type DemoState = {
  company: Company; posts: Post[]; opportunities: Opportunity[]; bids: Bid[]; products: Product[];
  saved: string[]; liked: string[]; following: string[]; messages: Message[];
};

/** The id of the signed-in preview workspace. */
export const ME = "me";
export const regions = ["Nairobi, Kenya", "Mombasa, Kenya", "Kisumu, Kenya", "Kampala, Uganda", "Dar es Salaam, Tanzania", "Arusha, Tanzania", "Kigali, Rwanda", "Addis Ababa, Ethiopia", "Juba, South Sudan"];
export const currencies = ["KES", "UGX", "TZS", "RWF", "ETB", "SSP", "USD"];
export const roles: Role[] = ["Buyer", "Printer", "Supplier", "Institution", "Creative"];
export const kinds: OpportunityKind[] = ["Print job", "Tender", "Supply request", "Trade printing"];
export const postKinds: PostKind[] = ["Update", "Portfolio", "Announcement"];
export const productCategories = ["Paper & substrates", "Packaging materials", "Inks & consumables", "Machinery", "Technical services", "Other"];

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((x) => x[0]?.toUpperCase()).join("") || "P";
}
export function uid() { return crypto.randomUUID(); }
export function plural(n: number, one: string, many = `${one}s`) { return `${n.toLocaleString("en")} ${n === 1 ? one : many}`; }
export function money(currency: string, amount: number) { return `${currency} ${amount.toLocaleString("en")}`; }
