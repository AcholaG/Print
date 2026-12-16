import type { Metadata } from "next";
import { OpportunityList } from "@/components/network/Views";
export const metadata: Metadata = { title: "Print jobs | Print" };
export default function Page() { return <OpportunityList kind="Print job" />; }
