import type { Metadata } from "next";
import { SavedView } from "@/components/network/Views";
export const metadata: Metadata = { title: "Saved | Print", robots: { index: false } };
export default function SavedPage() { return <SavedView />; }
