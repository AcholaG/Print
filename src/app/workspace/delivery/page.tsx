import { DeliveryForm } from "@/components/forms/DeliveryForm";
import { Notice } from "@/components/ui";
import { PageHead } from "@/components/workspace/PageHead";
import { requireSession } from "@/lib/auth";
import { parseDeliveryOptions } from "@/lib/orders/delivery";
import { sellerSettings } from "@/lib/orders/orders";
import { canManage } from "@/lib/team";

/** Delivery a printer or supplier offers on its orders. */
export default async function DeliveryPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const s = await requireSession();
  if (s.org.kind !== "printer" && s.org.kind !== "supplier") return <><PageHead title="Delivery" /><p className="muted">Delivery options are for printing businesses and suppliers.</p></>;
  const [settings, sp] = await Promise.all([sellerSettings(s.org.id), searchParams]);
  return (
    <>
      <PageHead title="Delivery" intro="Set how you deliver: within town or outside town, on foot, by motorbike, taxi, pickup, lorry or courier. A fixed fee is added to the order and paid with it (Printopia takes no commission on delivery). Leave the fee empty to agree it with each buyer. Buyers can always choose to collect." />
      {sp.saved ? <Notice>Saved.</Notice> : null}
      <DeliveryForm current={parseDeliveryOptions(settings?.deliveryOptions)} canEdit={canManage(s)} />
    </>
  );
}
