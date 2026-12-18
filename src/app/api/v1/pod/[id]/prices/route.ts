import { apiSession, notFound, route, uuidParam } from "@/lib/api/http";
import { orgCard } from "@/lib/api/present";
import { comparePrices, publicationFor } from "@/lib/books-data";

export const dynamic = "force-dynamic";

/** GET ?qty=100 : every printer offering this product, priced for the item (run of qty, and a proof copy where offered). */
export const GET = route<{ id: string }>(async (req, { id }) => {
  const s = await apiSession();
  const pub = await publicationFor(uuidParam(id, "That item"), s.org.id);
  if (!pub) throw notFound("That item");
  const qty = Math.min(Math.max(Math.floor(Number(new URL(req.url).searchParams.get("qty"))) || 100, 1), 1_000_000);
  const offers = await comparePrices(pub.publication.template, pub.spec, qty);
  return {
    quantity: qty,
    readyToOrder: pub.files.some((f) => f.purpose === "interior"),
    offers: offers.map((o) => ({ serviceId: o.service.id, serviceTitle: o.service.title, currency: o.service.currency, totalMinor: o.total, perCopyMinor: o.total != null ? Math.round(o.total / qty) : null,
      proofMinor: o.proof, problem: o.problem, leadTimeDays: o.service.leadTimeDays, printer: orgCard({ ...o.seller, kind: "printer" }) })),
  };
});
