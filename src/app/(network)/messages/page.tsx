import type { Metadata } from "next";
import { MessagesView } from "@/components/network/Views";
export const metadata: Metadata = { title: "Messages | Print", robots: { index: false } };
export default function MessagesPage() { return <MessagesView />; }
