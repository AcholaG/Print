import type { OpportunityKind } from "./model";

export const kindPath: Record<OpportunityKind, string> = {
  "Print job": "/jobs",
  Tender: "/tenders",
  "Supply request": "/suppliers?tab=Supply+requests",
  "Trade printing": "/trade",
};
export const kindFromParam: Record<string, OpportunityKind> = { job: "Print job", tender: "Tender", supply: "Supply request", trade: "Trade printing" };
export const kindParam: Record<OpportunityKind, string> = { "Print job": "job", Tender: "tender", "Supply request": "supply", "Trade printing": "trade" };
