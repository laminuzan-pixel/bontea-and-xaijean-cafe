// The Admin canvas icons (24px grid, k-i strokes from bontea-kiosk.css).
export const I = {
  sales: "M4 20V10 M10 20V4 M16 20v-7 M3 20h18",
  orders: "M6 3h12v18l-3-2-3 2-3-2-3 2Z M9 8h6 M9 12h6 M9 16h3",
  menu: "M6 8h12l-1.4 12.2a1 1 0 0 1-1 .8H8.4a1 1 0 0 1-1-.8Z M5 8h14 M13 8l2-6",
  options: "M4 6h9 M17 6h3 M15 4v4 M4 12h3 M11 12h9 M9 10v4 M4 18h11 M19 18h1 M17 16v4",
  staff: "M9 11a4 4 0 1 0 0-8a4 4 0 1 0 0 8Z M2 21a7 7 0 0 1 14 0 M16 3.5a4 4 0 0 1 0 7 M18 14.5a6 6 0 0 1 4 6.5",
  devices: "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z M11 18h2",
  settings: "M12 15a3 3 0 1 0 0-6a3 3 0 1 0 0 6Z M12 2v3 M12 19v3 M4.9 4.9l2.1 2.1 M17 17l2.1 2.1 M2 12h3 M19 12h3 M4.9 19.1 7 17 M17 7l2.1-2.1",
  qr: "M4 4h6v6H4Z M14 4h6v6h-6Z M4 14h6v6H4Z M14 14h2v2h-2Z M18 18h2v2h-2Z M14 18h2 M18 14h2",
  more: "M5 12h.01 M12 12h.01 M19 12h.01",
  signOut: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h11",
  close: "M6 6l12 12 M18 6 6 18",
  refund: "M3 12a9 9 0 1 0 3-6.7 M3 4v5h5 M12 8v8 M9.5 10.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4",
  soldout: "M6 8h12l-1.4 12.2a1 1 0 0 1-1 .8H8.4a1 1 0 0 1-1-.8Z M5 8h14 M9.5 12.5l5 5 M14.5 12.5l-5 5",
  cash: "M3 7h18v10H3Z M12 14.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5Z M6 10v4 M18 10v4",
  up: "M12 19V5 M6 11l6-6 6 6",
  down: "M12 5v14 M6 13l6 6 6-6",
  download: "M12 4v11 M7 10l5 5 5-5 M5 20h14",
  print: "M7 9V3h10v6 M7 17H4v-7h16v7h-3 M7 14h10v7H7Z",
  back: "M19 12H5 M11 6l-6 6 6 6",
};

export function Ic({ d, size }: { d: string; size?: 20 }) {
  return (
    <svg className={size ? "k-i k-i-20" : "k-i"} viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
