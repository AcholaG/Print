import { Suspense, type ReactNode } from "react";
import { Topbar } from "@/components/Topbar";
import { MAIN_LINKS } from "@/components/home/nav";
import { SiteFooter } from "@/components/home/SiteFooter";
import { getSession } from "@/lib/auth";
import "./home.css";

/** Discover: a full-width commercial page with horizontal navigation (no feed sidebars). */
export default async function HomeLayout({ children }: { children: ReactNode }) {
  const s = await getSession();
  return (
    <>
      <Suspense fallback={<header className="topbar" />}><Topbar account={s ? { name: s.org.name } : null} search={false} links={MAIN_LINKS} action={{ href: "/request-quote", label: "Request a Quote" }} /></Suspense>
      <main className="home">{children}</main>
      <SiteFooter />
    </>
  );
}
