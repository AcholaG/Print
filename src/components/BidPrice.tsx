import { money } from "@/lib/format";

/** A bid's price; a supplier's promotional price shows its standard price beside it. */
export function BidPrice({ bid }: { bid: { currency: string; amountMinor: number; regularAmountMinor: number | null } }) {
  return <>
    <strong>{money(bid.currency, bid.amountMinor)}</strong>
    {bid.regularAmountMinor === null ? null : <><br /><small className="muted">Promotional price · standard {money(bid.currency, bid.regularAmountMinor)}</small></>}
  </>;
}
