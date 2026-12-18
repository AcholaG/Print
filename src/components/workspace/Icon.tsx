// Line icons for the workspace menu (24px grid, current text colour). Ported from the Industrial Journal workspace.
const P: Record<string, string> = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  network: "M7 7a3 3 0 1 0 0 .01M17 7a3 3 0 1 0 0 .01M12 17a3 3 0 1 0 0 .01M9.5 8.5l1.5 6M14.5 8.5L13 14.5M10 7h4",
  rfq: "M9 4h6v3H9zM6 6H5v15h14V6h-1M8 12h8M8 16h5",
  inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 2h6l1-2h5",
  tender: "M14 3v5h5M6 3h8l5 5v13H6zM9 13h7M9 17h7",
  spark: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z",
  passport: "M6 3h12v18H6zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 17h6",
  receipt: "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3",
  truck: "M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  quote: "M5 3h10l4 4v14H5zM8 10h8M8 14h8M8 18h5",
  clients: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-3 3-5 6-5s6 2 6 5M16 5a3 3 0 0 1 0 6M18 15c2 .5 3 2.5 3 5",
  palette: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5S13 15 14 15h2a5 5 0 0 0 5-5c0-4-4-7-9-7M7.5 11h.01M10 7h.01M15 7.5h.01",
  building: "M4 21V5l8-2v18M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M3 21h18",
  badge: "M12 3l2.4 1.8 3-.2.8 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.8 2.9-3-.2L12 21l-2.4-1.8-3 .2-.8-2.9L3.4 14.7l1-2.8-1-2.8 2.4-1.8.8-2.9 3 .2zM9 12l2 2 4-4",
  report: "M5 3h14v18H5zM9 16v-3M12 16V9M15 16v-5",
  message: "M4 5h16v11H9l-5 4z",
  star: "M12 3l2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.5 6.4 20.4l1.1-6.3L3 9.7l6.2-.9z",
  chart: "M4 20V4M4 20h16M8 16l4-5 3 3 5-7",
  award: "M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10M8.5 13L7 21l5-3 5 3-1.5-8",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  key: "M15 7a4 4 0 1 1-3.9 5H9v2H7v2H4v-3l6.1-6.1A4 4 0 0 1 15 7zM16 8h.01",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  plus: "M12 5v14M5 12h14",
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  cart: "M3 4h2l2.5 11h11L21 7H7M9 20h.01M18 20h.01",
  megaphone: "M3 10v4l11 5V5zM14 9h3a3 3 0 0 1 0 6h-3M6 15l1 5h3l-1-4",
  book: "M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6M20 4v14h-6",
  print: "M7 9V3h10v6M7 18H4v-8h16v8h-3M7 14h10v7H7z",
  tag: "M3 12V3h9l9 9-9 9zM7.5 7.5h.01",
  calendar: "M4 5h16v16H4zM4 10h16M9 3v4M15 3v4",
  news: "M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  users: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 20c0-3 3-5 6-5s6 2 6 5M17 11a3 3 0 1 0 0-6M22 20c0-3-2-5-5-5",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
  bolt: "M13 3L5 14h6l-1 7 8-11h-6z",
};

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg className="ws-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] ?? P.grid} />
    </svg>
  );
}
