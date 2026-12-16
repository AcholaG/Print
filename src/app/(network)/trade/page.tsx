import type { Metadata } from "next";
import { OpportunityList } from "@/components/network/Views";
export const metadata: Metadata = { title: "Trade printing | Print" };
export default function Page() { return <OpportunityList kind="Trade printing" />; }
