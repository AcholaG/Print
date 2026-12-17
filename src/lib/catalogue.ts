export type PriceTier = {
  channel: "retail" | "wholesale";
  size: string;
  grade: string;
  minQuantity: number;
  unitPriceMinor: number;
};

export type ProductOffer = {
  currency: string;
  unit: string;
  tiers: PriceTier[];
  delivery: { area: string; terms: string; feeMinor: number | null } | null;
};
