"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { BadgeCheck, Ban, Lock, Pause, Play } from "lucide-react";
import { Thumb } from "@/components/thumb";
import { EXAMPLES } from "@/content/examples";

/*
 * "Get the highlights.", as on Apple's product pages: wide rounded cards in a
 * row that pages itself every five seconds, with dots and a pause button.
 * Native horizontal scrolling with snap, so a swipe or trackpad moves it too;
 * any touch pauses the autoplay. Five facts, one line each.
 */

const nexa = EXAMPLES.find((e) => e.key === "nexa") ?? EXAMPLES[0];

type Card = { line: ReactNode; art: ReactNode };

const CARDS: Card[] = [
  {
    line: <>Short videos from founders. <span>See who&rsquo;s building, and what.</span></>,
    art: <div className="v2-hl-thumb"><Thumb example={nexa} /></div>,
  },
  {
    line: <>One question per market. <span>Yes or No.</span></>,
    art: (
      <div className="v2-hl-yesno">
        <span className="is-yes">Yes</span>
        <span className="is-no">No</span>
      </div>
    ),
  },
  {
    line: <>Rules written first. <span>Locked once it opens.</span></>,
    art: <div className="v2-hl-icon"><Lock strokeWidth={1.4} /></div>,
  },
  {
    line: <>Every answer comes from <span>a named source.</span></>,
    art: <div className="v2-hl-icon"><BadgeCheck strokeWidth={1.4} /></div>,
  },
  {
    line: <>Founders never trade <span>their own markets.</span></>,
    art: <div className="v2-hl-icon"><Ban strokeWidth={1.4} /></div>,
  },
];

const EVERY_MS = 5000;

export function V2Highlights() {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(false);

  const go = useCallback((i: number) => {
    const el = track.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (!el || !card) return;
    const reduce = document.documentElement.dataset.motion !== "full";
    el.scrollTo({ left: card.offsetLeft - (el.clientWidth - card.clientWidth) / 2, behavior: reduce ? "auto" : "smooth" });
  }, []);

  // Which card is centred, from the scroll position.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const centre = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let bestDistance = Infinity;
      Array.from(el.children).forEach((child, i) => {
        const c = child as HTMLElement;
        const d = Math.abs(c.offsetLeft + c.clientWidth / 2 - centre);
        if (d < bestDistance) { bestDistance = d; best = i; }
      });
      setActive(best);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Play only while on screen, as Apple's galleries do.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    // With reduced motion it never pages by itself (and v2.css hides the pause button).
    const full = document.documentElement.dataset.motion === "full";
    const io = new IntersectionObserver(([entry]) => setVisible(full && entry.isIntersecting), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing || !visible) return;
    const t = window.setTimeout(() => go((active + 1) % CARDS.length), EVERY_MS);
    return () => window.clearTimeout(t);
  }, [active, playing, visible, go]);

  return (
    <div className="v2-hl" data-playing={playing && visible ? "true" : "false"}>
      <div className="v2-hl-track" ref={track} onPointerDown={() => setPlaying(false)} onWheel={(e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) setPlaying(false); }}>
        {CARDS.map((card, i) => (
          <article key={i} className="v2-hl-card" aria-roledescription="slide" aria-label={`${i + 1} of ${CARDS.length}`} data-on={i === active ? "true" : "false"}>
            <p className="v2-hl-line">{card.line}</p>
            <div className="v2-hl-art">{card.art}</div>
          </article>
        ))}
      </div>
      <div className="v2-hl-controls">
        <div className="v2-hl-dots" role="tablist" aria-label="Highlights">
          {CARDS.map((_, i) => (
            <button
              key={i}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Highlight ${i + 1}`}
              className="v2-hl-dot"
              data-on={i === active ? "true" : "false"}
              onClick={() => { setPlaying(false); go(i); }}
            >
              <i style={{ animationDuration: `${EVERY_MS}ms` }} />
            </button>
          ))}
        </div>
        <button type="button" className="v2-hl-play" aria-label={playing ? "Pause" : "Play"} onClick={() => setPlaying((p) => !p)}>
          {playing ? <Pause fill="currentColor" strokeWidth={0} /> : <Play fill="currentColor" strokeWidth={0} />}
        </button>
      </div>
    </div>
  );
}
