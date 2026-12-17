import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
const demo = process.env.PRINTOPIA_DEMO === "1";

export const metadata: Metadata = { title: "Printopia | The business of print, connected", description: "A network for printing companies, buyers and suppliers across East Africa.", ...(demo ? { robots: { index: false, follow: false } } : {}) };
export default function RootLayout({children}: {children:ReactNode}) {
  return <html lang="en"><body>{demo ? <p className="demo-banner">Printopia demo · Profiles, posts and opportunities are fictional.</p> : null}{children}</body></html>;
}
