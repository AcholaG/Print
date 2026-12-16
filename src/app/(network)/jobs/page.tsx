import type { Metadata } from "next";
import { OpportunityList } from "@/components/network/OpportunityList";
import type { Search } from "@/lib/viewer";

export const metadata: Metadata = { title: "Print jobs | Printopia" };
export default function Page({ searchParams }: { searchParams: Search }) { return <OpportunityList kind="print_job" searchParams={searchParams} />; }
