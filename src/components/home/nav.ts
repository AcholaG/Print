import type { TopLink } from "@/components/Topbar";

export const MAIN_LINKS: TopLink[] = [
  { href: "/#printing-services", label: "Printing Services" },
  { href: "/companies?tab=printer", label: "Find Printers" },
  { href: "/tenders", label: "Tenders" },
  { href: "/print-on-demand", label: "Print on Demand" },
  { label: "For Printers", children: [
    { href: "/jobs", label: "Find Print Jobs" },
    { href: "/suppliers", label: "Source Supplies" },
    { href: "/trade", label: "Trade Printing" },
    { href: "/feed", label: "Industry Feed" },
    { href: "/sign-up?type=printer", label: "List a Printing Business" },
  ] },
  { label: "For Suppliers", children: [
    { href: "/suppliers", label: "Supplier Marketplace" },
    { href: "/suppliers?tab=requests", label: "Find Supply Requests" },
    { href: "/tenders?audience=supplier", label: "Supply Tenders" },
    { href: "/sign-up?type=supplier", label: "List as a Supplier" },
  ] },
];
