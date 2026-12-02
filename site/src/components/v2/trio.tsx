"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MarketCard } from "@/components/v2/market-card";
import { LUMENLY, PULSEWELL, VERDANT } from "@/content/showcase";

gsap.registerPlugin(ScrollTrigger);

/*
 * After the walkthrough, the one card becomes three, each with the line that
 * says who decides it: the FDA, Y Combinator, a prize's jury (DECISIONS.md
 * 2026-10-21: milestones someone other than the founder decides). On wide
 * screens the middle card stands in front and the other two slide out to
 * its sides as the section scrolls in; narrower, they sit in a row that
 * swipes on its own, starting on the middle one.
 */

const SIZES_SIDE = "(max-width: 1068px) min(84vw, 400px), 416px";

export function V2Trio() {
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = row.current;
    if (!el) return;

    // Narrower screens: a row that swipes, starting on the middle card, and
    // a Tab stop only while it can actually scroll.
    const centre = el.querySelector<HTMLElement>(".is-centre");
    if (centre && window.innerWidth < 1069) {
      el.scrollLeft = centre.offsetLeft - (el.clientWidth - centre.offsetWidth) / 2;
    }
    const sync = () => { el.tabIndex = el.scrollWidth > el.clientWidth + 1 ? 0 : -1; };
    sync();
    window.addEventListener("resize", sync);

    const mm = gsap.matchMedia();
    if (document.documentElement.dataset.motion === "full") {
      mm.add({ wide: "(min-width: 1280px)", mid: "(min-width: 1069px) and (max-width: 1279.98px)" }, (c) => {
        const reach = c.conditions?.wide ? 432 : 360;
        const trigger = { trigger: el, start: "top 85%", end: "center 60%", scrub: 0.6 };
        gsap.fromTo(".m-trio .is-centre", { y: 48, opacity: 0 }, { y: 0, opacity: 1, ease: "none", scrollTrigger: trigger });
        gsap.fromTo(".m-trio .is-left", { x: 0, scale: 0.8, opacity: 0 }, { x: -reach, scale: 0.86, opacity: 0.85, ease: "none", scrollTrigger: trigger });
        gsap.fromTo(".m-trio .is-right", { x: 0, scale: 0.8, opacity: 0 }, { x: reach, scale: 0.86, opacity: 0.85, ease: "none", scrollTrigger: trigger });
      });
    }
    return () => {
      window.removeEventListener("resize", sync);
      mm.revert();
    };
  }, []);

  return (
    <section className="m-section m-trio" aria-labelledby="trio-title">
      <h2 id="trio-title" className="m-heading" data-v-reveal="">Every question has a judge.</h2>
      <div className="m-trio-row" ref={row} role="region" aria-label="Example markets">
        <MarketCard as="article" card={LUMENLY} variant="trio" sizes={SIZES_SIDE} className="m-trio-card is-left" />
        <MarketCard as="article" card={PULSEWELL} variant="trio" glow sizes={SIZES_SIDE} className="m-trio-card is-centre" />
        <MarketCard as="article" card={VERDANT} variant="trio" sizes={SIZES_SIDE} className="m-trio-card is-right" />
      </div>
    </section>
  );
}
