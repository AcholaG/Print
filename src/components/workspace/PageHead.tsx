import type { ReactNode } from "react";
export function PageHead({ title, intro, action }: { title: string; intro?: string; action?: ReactNode }) {
  return <div className="ws-pagehead"><div><h1 className="ws-title">{title}</h1>{intro ? <p className="ws-intro">{intro}</p> : null}</div>{action}</div>;
}
