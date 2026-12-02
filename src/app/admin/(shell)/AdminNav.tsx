"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { signOutOwnerAction } from "@/app/admin/actions";
import { leaveAnimation } from "@/app/leaveAnimation";
import { strings } from "@/lib/strings";
import { I, Ic } from "./icons";

const t = strings.admin;
const n = t.shell.nav;
const links = [
  { href: "/admin", label: n.sales, icon: I.sales },
  { href: "/admin/orders", label: n.orders, icon: I.orders },
  { href: "/admin/menu", label: n.menu, icon: I.menu },
  { href: "/admin/menu/options", label: n.options, icon: I.options },
  { href: "/admin/staff", label: n.staff, icon: I.staff },
  { href: "/admin/devices", label: n.devices, icon: I.devices },
  { href: "/admin/settings", label: n.settings, icon: I.settings },
  { href: "/admin/qr", label: n.qr, icon: I.qr },
];
const PHONE = 3; // phones show Sales, Orders and Menu; the rest are behind More

/** The Admin nav: a pill in the header on wide screens, a dock at the bottom on tablets and phones (canvas admin.css does the moves). */
export function AdminNav() {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const moreBtn = useRef<HTMLButtonElement>(null);
  // The most specific link that matches wins (so /admin/menu/options isn't also "Menu").
  const current = links.filter((l) => path === l.href || (l.href !== "/admin" && path.startsWith(`${l.href}/`))).at(-1)?.href;
  const close = () => {
    setMore(false);
    moreBtn.current?.focus({ preventScroll: true });
  };
  return (
    <nav className="ad-nav" aria-label={t.home}>
      {links.map((l, i) => (
        <Link key={l.href} href={l.href} className={i >= PHONE ? "ad-navi ad-navi-extra" : "ad-navi"} aria-current={l.href === current ? "page" : undefined}>
          <Ic d={l.icon} />
          <span className="ad-navi-long">{l.label[0]}</span>
          <span className="ad-navi-short">{l.label[1]}</span>
        </Link>
      ))}
      <button
        ref={moreBtn}
        type="button"
        className="ad-navi ad-navi-more"
        aria-haspopup="dialog"
        aria-expanded={more}
        aria-current={links.slice(PHONE).some((l) => l.href === current) ? "page" : undefined}
        onClick={() => setMore(true)}
      >
        <Ic d={I.more} />
        <span className="ad-navi-long">{t.shell.more}</span>
        <span className="ad-navi-short">{t.shell.more}</span>
      </button>
      <form action={signOutOwnerAction}>
        <button type="submit" className="ad-navi ad-signout">
          <Ic d={I.signOut} />
          <span className="ad-navi-long">{t.signOut}</span>
          <span className="ad-navi-short">{t.signOut}</span>
        </button>
      </form>
      {more && <MoreSheet current={current} onClose={close} onGo={() => setMore(false)} />}
    </nav>
  );
}

/** Phones: the rest of the nav as a bottom sheet. Focus goes to its heading; Escape, the scrim and Close shut it. Portaled out of the page's size container, which would trap position: fixed. */
function MoreSheet({ current, onClose, onGo }: { current?: string; onClose: () => void; onGo: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return createPortal(
    <div ref={leaveAnimation} className="k-ovl ad-ovl" role="dialog" aria-modal="true" aria-labelledby="ad-more-h" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <button type="button" className="k-scrim" aria-label={t.close} tabIndex={-1} onClick={onClose} />
      <div className="ad-sheet">
        <div className="ad-sheet-head">
          <h2 className="ad-h2" id="ad-more-h" tabIndex={-1} ref={heading}>
            {t.shell.more}
          </h2>
          <button type="button" className="ad-iconbtn" aria-label={t.close} onClick={onClose}>
            <Ic d={I.close} />
          </button>
        </div>
        {links.slice(PHONE).map((l) => (
          <Link key={l.href} href={l.href} className="ad-sheet-item" aria-current={l.href === current ? "page" : undefined} onClick={onGo}>
            <Ic d={l.icon} />
            {l.label[0]}
          </Link>
        ))}
        <form action={signOutOwnerAction}>
          <button type="submit" className="ad-sheet-item">
            <Ic d={I.signOut} />
            {t.signOut}
          </button>
        </form>
      </div>
    </div>,
    document.body,
  );
}
