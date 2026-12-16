import type { ReactNode } from "react";
import { Shell } from "@/components/network/Shell";

export default function NetworkLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
