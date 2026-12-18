import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { MenuCloser } from "@/components/MenuCloser";
import "./globals.css";

// PRINTOPIA_DEMO=1 marks a demo deployment (fictional data): a banner on every page and no search indexing.
// Read per request, not at module load, so a Worker's vars always apply.
const isDemo = () => process.env.PRINTOPIA_DEMO === "1";

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Printopia | The business of print, connected", description: "A network for printing companies, buyers and suppliers across East Africa.", ...(isDemo() ? { robots: { index: false, follow: false } } : {}) };
}
export default function RootLayout({children}: {children:ReactNode}) {
  return <html lang="en"><body>{isDemo() ? <p className="demo-banner">Printopia demo · Profiles, posts and opportunities are fictional.</p> : null}{children}<Suspense fallback={null}><MenuCloser /></Suspense></body></html>;
}
