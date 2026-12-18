import type { Metadata } from "next";
import { OpportunityList } from "@/components/network/OpportunityList";
import type { Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Trade printing | Printopia" };
export default function Page({ searchParams }: { searchParams: Search }) { return <OpportunityList kind="trade_printing" searchParams={searchParams} />; }
