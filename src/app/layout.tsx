import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
export const metadata: Metadata = { title: "Printopia | The business of print, connected", description: "A network for printing companies, buyers and suppliers across East Africa." };
export default function RootLayout({children}: {children:ReactNode}) {
  return <html lang="en"><body>{children}</body></html>;
}
