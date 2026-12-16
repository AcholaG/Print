import type { Metadata } from "next";
import { CompaniesView } from "@/components/network/Views";
export const metadata: Metadata = { title: "Company directory | Print" };
export default function CompaniesPage() { return <CompaniesView />; }
