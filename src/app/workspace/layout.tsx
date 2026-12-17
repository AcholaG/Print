import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Topbar } from "@/components/Topbar";
import { WorkspaceNav } from "@/components/workspace/WorkspaceNav";
import { requireSession } from "@/lib/auth";
import "./workspace.css";

export const metadata: Metadata = { title: "Workspace | Printopia", robots: { index: false } };

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const s = await requireSession();
  return (
    <>
      <Suspense fallback={<header className="topbar" />}><Topbar account={{ name: s.org.name, slug: s.org.slug, kind: s.org.kind }} search={false} /></Suspense>
      <div className="ws-shell">
        <WorkspaceNav s={s} />
        <main className="ws-main">{children}</main>
      </div>
    </>
  );
}
