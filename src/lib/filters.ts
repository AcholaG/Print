"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export const ALL_LOCATIONS = "All locations";

/** Search, location and tab filters kept in the address, so a filtered list can be shared and the back button works. */
export function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const q = params.get("q") ?? "";
  const region = params.get("in") ?? ALL_LOCATIONS;
  const tab = params.get("tab") ?? "All";
  function set(key: "q" | "in" | "tab", value: string) {
    const next = new URLSearchParams(params.toString());
    if (!value || value === "All" || value === ALL_LOCATIONS) next.delete(key); else next.set(key, value);
    const s = next.toString();
    router.replace(s ? `${path}?${s}` : path, { scroll: false });
  }
  const match = (...values: string[]) => values.join(" ").toLowerCase().includes(q.toLowerCase().trim());
  const inRegion = (location: string) => region === ALL_LOCATIONS || location === region;
  return { q, region, tab, set, match, inRegion };
}
