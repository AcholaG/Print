import { z } from "zod";
import { deliveryMethods, deliveryZones, serviceTypes, serviceUnits } from "@/lib/catalogue";
import { priceMinor } from "@/lib/forms";

const charge = z.string().trim().max(30).refine((value) => !value || priceMinor(value) !== null, "Enter a valid rate or leave it blank for a quote.");
const serviceSchema = z.object({
  type: z.enum(serviceTypes),
  name: z.string().trim().max(80),
  unit: z.enum(serviceUnits),
  rate: charge,
  terms: z.string().trim().max(300),
}).refine((row) => row.type !== "other" || row.name.length >= 2, "Enter a name for the service.");
const deliverySchema = z.object({
  method: z.enum(deliveryMethods),
  zone: z.enum(deliveryZones),
  area: z.string().trim().min(2, "Enter the delivery area.").max(200),
  fee: charge,
  terms: z.string().trim().max(400),
});

function parseRows<T>(form: FormData, field: string, schema: z.ZodType<T>) {
  const entries = form.getAll(field);
  const errors: Record<string, string> = {};
  const rows: T[] = [];
  if (entries.length > 12) return { rows, errors: { [field]: "Add up to 12 options." } };
  for (const [index, entry] of entries.entries()) {
    let value: unknown;
    if (typeof entry === "string" && entry.length <= 4096) {
      try { value = JSON.parse(entry); } catch { /* Invalid rows return a field error below. */ }
    }
    const result = schema.safeParse(value);
    if (result.success) rows.push(result.data);
    else errors[`${field}-${index}`] = result.error.issues[0]?.message ?? "Check this option.";
  }
  return { rows, errors };
}

export function parseCatalogueOptions(form: FormData) {
  const services = parseRows(form, "serviceOption", serviceSchema);
  const delivery = parseRows(form, "deliveryOption", deliverySchema);
  return {
    errors: { ...services.errors, ...delivery.errors },
    services: services.rows.map(({ rate, ...row }) => ({ ...row, name: row.type === "other" ? row.name : "", rateMinor: rate ? priceMinor(rate) : null })),
    deliveryOptions: delivery.rows.map(({ fee, ...row }) => ({ ...row, feeMinor: fee ? priceMinor(fee) : null })),
  };
}
