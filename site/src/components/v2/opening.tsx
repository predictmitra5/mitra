"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/*
 * The opening of the Apple-style example (DECISIONS.md 2026-12-02): black, the
 * logo in the middle, "all the lotuses coming together into the logo". Seven
 * copies of the real lotus (public/brand/mitra-lotus-lines.svg) start scattered
 * and faint, sweep into one place, and become the solid mark
 * (mitra-lotus.svg); then the wordmark slides out of it (mitra-logo.svg). No
 * shape is redrawn: every frame is the owner's own artwork.
 *
 * The lockup is 517 × 134 and its lotus starts at x = 319, so the lotus alone
 * is centred by moving the lockup left by (319 + 99) / 517 − 0.5 = 30.85%.
 */

const GHOSTS = 7;
const CENTRE_SHIFT = "-30.85%";

export function V2Opening() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    document.documentElement.classList.add("v2-js");
    const full = document.documentElement.dataset.motion === "full";
    const nav = document.querySelector<HTMLElement>(".v2-nav");
    const lockup = el.querySelector<HTMLElement>(".v2-lockup-inner");
    const word = el.querySelector<HTMLElement>(".v2-word");
    const lotus = el.querySelector<HTMLElement>(".v2-lotus");
    const ghosts = gsap.utils.toArray<HTMLElement>(el.querySelectorAll(".v2-ghost"));
    const cue = el.querySelector<HTMLElement>(".v2-cue");

    if (!full) {
      gsap.set(lockup, { x: 0 });
      gsap.set(word, { clipPath: "inset(0% 38% 0% 0%)" });
      gsap.set([lotus, nav, cue], { opacity: 1 });
      gsap.set(ghosts, { opacity: 0 });
      return;
    }

    const ctx = gsap.context(() => {
      // Where each lotus starts: around the centre, at different distances,
      // sizes and turns, so they arrive from every side.
      const w = window.innerWidth;
      const h = window.innerHeight;
      ghosts.forEach((ghost, i) => {
        const angle = (i / GHOSTS) * Math.PI * 2 - Math.PI / 2 + 0.35;
        const reach = 0.75 + (i % 3) * 0.14;
        gsap.set(ghost, {
          x: Math.cos(angle) * w * 0.44 * reach,
          y: Math.sin(angle) * h * 0.38 * reach,
          scale: 0.55 + ((i * 37) % 10) / 10,
          rotation: ((i * 53) % 60) - 30,
          opacity: 0,
        });
      });
      gsap.set(lockup, { x: CENTRE_SHIFT });
      gsap.set(word, { clipPath: "inset(0% 38% 0% 62%)" });
      gsap.set(lotus, { opacity: 0, scale: 0.94 });

      const tl = gsap.timeline({ delay: 0.1 });
      tl.to(ghosts, { opacity: 0.75, duration: 0.7, ease: "power1.out", stagger: 0.07 })
        .to(ghosts, { x: 0, y: 0, scale: 1, rotation: 0, duration: 2.1, ease: "power4.inOut", stagger: 0.06 }, 0.15)
        .to(lotus, { opacity: 1, scale: 1, duration: 0.9, ease: "power2.out" }, 2.05)
        .to(ghosts, { opacity: 0, duration: 0.7, ease: "power1.in" }, 2.15)
        .to(lockup, { x: 0, duration: 1.25, ease: "power3.inOut" }, 2.85)
        .to(word, { clipPath: "inset(0% 38% 0% 0%)", duration: 1.25, ease: "power3.inOut" }, 2.85)
        .to(nav, { opacity: 1, duration: 0.8, ease: "power1.out" }, 3.6)
        .to(cue, { opacity: 1, duration: 0.8, ease: "power1.out" }, 3.9);

      // Scrolling away: the logo settles back and fades, as Apple's openings do.
      gsap.to(el.querySelector(".v2-lockup"), {
        scale: 0.86,
        opacity: 0,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true },
      });
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <div className="v2-opening" ref={root}>
      <h1 className="v2-sr">Mitra, a prediction market for startups</h1>
      <div className="v2-lockup" aria-hidden="true">
        <div className="v2-lockup-inner">
          <span className="v2-word" />
          <span className="v2-lotus-slot">
            {Array.from({ length: GHOSTS }, (_, i) => <span key={i} className="v2-ghost" />)}
            <span className="v2-lotus" />
          </span>
        </div>
      </div>
      <span className="v2-cue" aria-hidden="true" />
    </div>
  );
}
