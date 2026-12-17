import type { TopLink } from "@/components/Topbar";

export const MAIN_LINKS: TopLink[] = [
  { href: "/#printing-services", label: "Printing Services" },
  { href: "/companies?tab=printer", label: "Find Printers" },
  { href: "/tenders", label: "Tenders" },
  { label: "For Printers & Suppliers", children: [
    { href: "/jobs", label: "Find Print Jobs" },
    { href: "/suppliers", label: "Supplier Marketplace" },
    { href: "/trade", label: "Trade Printing" },
    { href: "/feed", label: "Industry Feed" },
    { href: "/sign-up?type=printer", label: "List a Printing Business" },
    { href: "/sign-up?type=supplier", label: "List as a Supplier" },
  ] },
];
