import type { Metadata } from "next";
import { OpportunityView } from "@/components/network/Views";
export const metadata: Metadata = { title: "Opportunity | Print" };
export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OpportunityView id={id} />;
}
