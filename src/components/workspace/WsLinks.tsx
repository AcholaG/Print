"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

export type WsItem = { href: string; label: string; icon: string; count?: number; exact?: boolean };

export function WsLinks({ items }: { items: WsItem[] }) {
  const path = usePathname();
  return (
    <ul>{items.map((i) => {
      const current = i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
      return (
        <li key={i.href}>
          <Link href={i.href} aria-current={current ? "page" : undefined}>
            <Icon name={i.icon} /><span>{i.label}</span>
            {i.count ? <i className="ws-count" aria-label={`${i.count} need attention`}>{i.count > 99 ? "99+" : i.count}</i> : null}
          </Link>
        </li>
      );
    })}</ul>
  );
}
