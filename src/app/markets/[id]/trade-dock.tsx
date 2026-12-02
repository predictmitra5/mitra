"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Side } from "@/modules/exchange/format";
import { Avatar } from "@/app/components/market/market-card";
import { useLiveQuotes } from "@/app/components/market/live-quotes";
import { TradePanel, type TradeAccess } from "./trade-panel";

/*
 * Where the trade panel lives (decided 2026-09-24). On a desktop it is a sticky
 * panel on the right. On a phone it is hidden behind a bottom bar, Buy Yes and
 * Buy No with their prices, and opens as a bottom sheet. It is one panel either
 * way, moved by the stylesheet, so there is only ever one form on the page.
 *
 * Opening a market from a feed card's Yes or No (?side=) chooses that side and,
 * on a phone, opens the sheet.
 */

const PHONE = "(max-width: 899px)";

function watchPhone(onChange: () => void) {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function TradeDock({
  marketId, title, name, photo, mark, yesAskCents = null, noAskCents = null, access, balanceMicro,
  allowanceMicro, heldYesMicro, heldNoMicro, initialSide, openInitially, tradingOpen, position, demo = false,
}: {
  marketId: string;
  title: string;
  name: string;
  photo: string | null;
  /** The startup's mark, drawn instead of initials when given. */
  mark?: ReactNode;
  yesPrice: number;
  yesAskCents?: number | null;
  noAskCents?: number | null;
  access: TradeAccess;
  balanceMicro: number | null;
  allowanceMicro: number | null;
  heldYesMicro: number;
  heldNoMicro: number;
  heldYesCostMicro?: number;
  heldNoCostMicro?: number;
  initialSide: Side;
  openInitially: boolean;
  tradingOpen: boolean;
  /** The trader's position, shown under the panel on a desktop. */
  position: ReactNode;
  /** A demo market: its prices are simulated and it takes no orders (2026-11-15). */
  demo?: boolean;
}) {
  const live = useLiveQuotes([marketId]);
  const quote = live.get(marketId);
  const [side, setSide] = useState<Side>(initialSide);
  const [open, setOpen] = useState(openInitially);
  const phone = useSyncExternalStore(watchPhone, () => window.matchMedia(PHONE).matches, () => false);
  const sheet = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const modal = phone && open;

  // While the sheet is open on a phone: the page behind stays still, focus moves
  // into the sheet and stays there, and Escape closes it.
  useEffect(() => {
    if (!modal) return;
    const node = sheet.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); return; }
      if (event.key !== "Tab" || !node) return;
      const focusable = [...node.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled])")];
      if (focusable.length === 0) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      opener.current?.focus();
    };
  }, [modal]);

  function selectSide(next: Side) {
    setSide(next);
    const address = new URL(window.location.href);
    address.searchParams.set("side", next.toLowerCase());
    window.history.replaceState(null, "", address.pathname + address.search);
  }

  function openWith(next: Side, button: HTMLButtonElement) {
    opener.current = button;
    selectSide(next);
    setOpen(true);
  }

  const yes = quote ? quote.yesAskCents : yesAskCents;
  const no = quote ? quote.noAskCents : noAskCents;
  return (
    <>
      <aside className={`dock${open ? " is-open" : ""}`} aria-label="Trade this market">
        <button type="button" className="dock-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />
        <div className="dock-sheet rise" ref={sheet} tabIndex={-1}
          role={modal ? "dialog" : undefined} aria-modal={modal ? true : undefined} aria-labelledby={`trade-title-${marketId}`}>
          <span className="dock-grip" aria-hidden="true" />
          <div className="trade-head">
            {mark ?? <Avatar name={name} photo={photo} size={32} shape="square" />}
            <h2 id={`trade-title-${marketId}`}>{title}</h2>
            <button type="button" className="dock-close" onClick={() => setOpen(false)}>Close</button>
          </div>
          <TradePanel marketId={marketId} yesAskCents={yes} noAskCents={no} access={access} balanceMicro={balanceMicro} allowanceMicro={allowanceMicro}
            heldYes={Math.floor(heldYesMicro / 1_000_000)} heldNo={Math.floor(heldNoMicro / 1_000_000)} side={side} onSide={selectSide} demo={demo} />
        </div>
        {position}
      </aside>
      {tradingOpen && (
        <div className="buy-bar">
          <button type="button" className="buy-bar-yes" aria-label={yes === null ? "Buy Yes" : `Buy Yes at ${yes}¢`} onClick={(event) => openWith("YES", event.currentTarget)}>
            <span>Buy Yes</span>{yes !== null && <span>{yes}¢</span>}
          </button>
          <button type="button" className="buy-bar-no" aria-label={no === null ? "Buy No" : `Buy No at ${no}¢`} onClick={(event) => openWith("NO", event.currentTarget)}>
            <span>Buy No</span>{no !== null && <span>{no}¢</span>}
          </button>
        </div>
      )}
    </>
  );
}
