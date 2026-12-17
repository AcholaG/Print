import { money } from "@/lib/format";

export function BidPrice({ bid }: { bid: { currency: string; amountMinor: number; regularAmountMinor: number | null } }) {
  return <>
    <strong>{money(bid.currency, bid.amountMinor)}</strong>
    {bid.regularAmountMinor === null ? null : <><br /><small className="muted">Promotional price · Standard {money(bid.currency, bid.regularAmountMinor)}</small></>}
  </>;
}
