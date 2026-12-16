import type { Metadata } from "next";
import { OpportunityList } from "@/components/network/Views";
export const metadata: Metadata = { title: "Tenders | Print" };
export default function Page() { return <OpportunityList kind="Tender" />; }
