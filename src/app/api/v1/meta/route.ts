import { currencies, productCategories, regions } from "@/lib/accounts";
import { route } from "@/lib/api/http";
import { paystackEnabled } from "@/lib/billing/paystack";
import { PRINT_CATEGORIES, SUPPLY_CATEGORIES } from "@/lib/categories";
import { deliveryMethodLabels, deliveryZoneLabels } from "@/lib/orders/delivery";
import { STATUS_LABEL } from "@/lib/orders/orders";
import { TERMS_VERSION } from "@/lib/legal";

export const dynamic = "force-dynamic";

/** GET: lists and settings the app needs before sign-in (no account required). */
export const GET = route(async () => ({
  apiVersion: 1,
  termsVersion: TERMS_VERSION, termsUrl: "/terms", privacyUrl: "/privacy",
  regions, currencies, productCategories,
  printCategories: PRINT_CATEGORIES, supplyCategories: SUPPLY_CATEGORIES,
  deliveryZones: deliveryZoneLabels, deliveryMethods: deliveryMethodLabels,
  orderStatuses: STATUS_LABEL,
  onlinePayments: paystackEnabled(),
}));
