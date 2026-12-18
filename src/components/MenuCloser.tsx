"use client";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// The mobile menus are CSS-only (a hidden checkbox or a <details>), and pages change without a full reload, so
// nothing closed them: after tapping a link the menu stayed open over the new page. This closes every menu when the
// page changes, when a link inside a menu is tapped (even to the current page), on Escape, and when tapping outside
// an open dropdown.
const CHECKS = "input.nav-check, input.ws-menu-check";
const DROPDOWNS = "details.toplinks-group[open], details.ws-create[open]";
const MENUS = ".sidebar, .ws-side-nav, .toplinks, .dept-strip";

function closeAll() {
  document.querySelectorAll<HTMLInputElement>(CHECKS).forEach((c) => { c.checked = false; });
  document.querySelectorAll<HTMLDetailsElement>(DROPDOWNS).forEach((d) => { d.open = false; });
}

export function MenuCloser() {
  const path = usePathname();
  const search = useSearchParams();
  useEffect(() => { closeAll(); }, [path, search]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t?.closest) return;
      if (t.closest("a[href]") && t.closest(MENUS)) { closeAll(); return; }
      // Tapping outside an open dropdown closes it (and other dropdowns when opening one).
      closeDropdownsOutside(t.closest("details"));
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeAll(); };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); };
  }, []);
  return null;
}

function closeDropdownsOutside(inside: Element | null) {
  document.querySelectorAll<HTMLDetailsElement>(DROPDOWNS).forEach((d) => { if (d !== inside) d.open = false; });
}
