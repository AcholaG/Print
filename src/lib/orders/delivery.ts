// Delivery a seller offers: a zone (within town, outside town, a named area) × a method (on foot, motorbike, taxi,
// pickup, lorry, courier/parcel service, arranged) with a flat fee, or "agreed per order" (no fee: buyer and seller
// agree it, and it is paid outside Printopia). Flat fees are added to the order total; no commission is taken on them.
// Shared by the browser and the server.
import { z } from "zod";

export const deliveryZones = ["within_town", "outside_town", "specified_area"] as const;
export const deliveryZoneLabels = { within_town: "Within town", outside_town: "Outside town", specified_area: "Specified area" } as const;
export const deliveryMethods = ["walking", "motorbike", "taxi", "pickup", "lorry", "courier", "arranged"] as const;
export const deliveryMethodLabels = {
  walking: "On foot", motorbike: "Motorbike (boda)", taxi: "Taxi", pickup: "Pickup truck", lorry: "Lorry",
  courier: "Courier or parcel service", arranged: "Arranged with the seller",
} as const;

export const deliveryOptionSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{1,16}$/),
  zone: z.enum(deliveryZones),
  method: z.enum(deliveryMethods),
  area: z.string().trim().min(2, "Enter the area, e.g. Nairobi CBD or Nairobi to Nakuru.").max(200),
  /** null: agreed per order (not charged on Printopia). 0: free. */
  feeMinor: z.number().int().min(0).max(1e10).nullable(),
  terms: z.string().trim().max(300),
});
export type DeliveryOption = z.infer<typeof deliveryOptionSchema>;

export function parseDeliveryOptions(value: unknown): DeliveryOption[] {
  const p = z.array(deliveryOptionSchema).max(12).safeParse(value);
  return p.success ? p.data : [];
}

export const deliveryLabel = (o: Pick<DeliveryOption, "zone" | "method" | "area">) =>
  `${deliveryZoneLabels[o.zone]} · ${deliveryMethodLabels[o.method]} · ${o.area}`;

/** Commission applies to the goods only: the part of a payment that is delivery carries none. */
export function goodsShare(amountMinor: number, totalMinor: number, deliveryFeeMinor: number) {
  if (!deliveryFeeMinor || totalMinor <= 0) return amountMinor;
  return Math.floor((amountMinor * (totalMinor - deliveryFeeMinor)) / totalMinor);
}
