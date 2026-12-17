export type PriceTier = {
  channel: "retail" | "wholesale";
  size: string;
  grade: string;
  minQuantity: number;
  unitPriceMinor: number;
};

export const serviceTypes = ["branding", "sticker_application", "other"] as const;
export const serviceLabels = { branding: "Branding", sticker_application: "Sticker application", other: "Other service" } as const;
export const serviceUnits = ["job", "square_metre", "item"] as const;
export const serviceUnitLabels = { job: "job", square_metre: "m²", item: "item" } as const;

export type AdditionalService = {
  type: typeof serviceTypes[number];
  name: string;
  unit: typeof serviceUnits[number];
  rateMinor: number | null;
  terms: string;
};

export const deliveryMethods = ["arranged", "walking", "motorbike", "taxi", "pickup", "lorry"] as const;
export const deliveryMethodLabels = {
  arranged: "Arranged with supplier", walking: "On foot", motorbike: "Motorbike",
  taxi: "Taxi", pickup: "Pickup truck", lorry: "Lorry",
} as const;
export const deliveryZones = ["within_town", "outside_town", "specified_area"] as const;
export const deliveryZoneLabels = { within_town: "Within town", outside_town: "Outside town", specified_area: "Specified area" } as const;

type DeliveryTerms = { area: string; terms: string; feeMinor: number | null };
export type DeliveryOption = DeliveryTerms & {
  zone: typeof deliveryZones[number];
  method: typeof deliveryMethods[number];
};

export type ProductOffer = {
  currency: string;
  unit: string;
  tiers: PriceTier[];
  delivery: DeliveryTerms | null;
  deliveryOptions?: DeliveryOption[];
  services?: AdditionalService[];
};

/** Previous listings stored one delivery area without a vehicle or zone. */
export function deliveryOptionsFor(offer?: ProductOffer | null): DeliveryOption[] {
  if (offer?.deliveryOptions) return offer.deliveryOptions;
  return offer?.delivery ? [{ ...offer.delivery, zone: "specified_area", method: "arranged" }] : [];
}
