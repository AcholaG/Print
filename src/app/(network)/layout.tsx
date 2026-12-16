import type { ReactNode } from "react";
import { NetworkShell } from "@/components/network/NetworkShell";

export default function NetworkLayout({ children }: { children: ReactNode }) {
  return <NetworkShell>{children}</NetworkShell>;
}
