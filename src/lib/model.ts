export type Role = "Buyer" | "Printer" | "Supplier" | "Institution" | "Creative";
export type OpportunityKind = "Print job" | "Tender" | "Supply request" | "Trade printing";
export type Company = {id:string;name:string;role:Role;location:string;description:string;services:string[];initials:string;};
export type Post = {id:string;author:string;role:Role;location:string;body:string;kind:"Update"|"Portfolio"|"Announcement";likes:number;comments:string[];time:string;};
export type Opportunity = {id:string;title:string;kind:OpportunityKind;buyer:string;location:string;specifications:string;quantity:string;deadline:string;budget:string;currency:string;status:"Open"|"Awarded";};
export type Bid = {id:string;opportunityId:string;bidder:string;price:string;currency:string;leadTime:string;details:string;};
export type Product = {id:string;supplier:string;title:string;category:string;location:string;description:string;};
export type Message = {id:string;recipient:string;body:string;};
export type DemoState = {company:Company;posts:Post[];opportunities:Opportunity[];bids:Bid[];products:Product[];saved:string[];liked:string[];following:string[];messages:Message[];};
export const regions = ["Nairobi, Kenya","Mombasa, Kenya","Kisumu, Kenya","Kampala, Uganda","Dar es Salaam, Tanzania","Arusha, Tanzania","Kigali, Rwanda","Addis Ababa, Ethiopia","Juba, South Sudan"];
export const currencies = ["KES","UGX","TZS","RWF","ETB","SSP","USD"];
export const roles:Role[] = ["Buyer","Printer","Supplier","Institution","Creative"];
export const kinds:OpportunityKind[] = ["Print job","Tender","Supply request","Trade printing"];
export function initials(name:string) {return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join("") || "P";}
export function uid(){return crypto.randomUUID();}
