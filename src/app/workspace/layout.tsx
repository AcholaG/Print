import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Topbar } from "@/components/Topbar";
import { WorkspaceNav } from "@/components/workspace/WorkspaceNav";
import "./workspace.css";

export const metadata: Metadata = { title: "Workspace | Print", robots: { index: false } };

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Suspense fallback={<header className="topbar" />}><Topbar search={false} /></Suspense>
      <div className="ws-shell">
        <WorkspaceNav />
        <main className="ws-main"><Suspense>{children}</Suspense></main>
      </div>
    </>
  );
}
