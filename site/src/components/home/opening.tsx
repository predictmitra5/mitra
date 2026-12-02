"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
// A phone's address bar showing and hiding is not a resize worth
// re-measuring for: re-measuring mid-scroll is what made the dock stutter.
ScrollTrigger.config({ ignoreMobileResize: true });

/*
 * The opening of the home page (DECISIONS.md 2026-12-02): black, the logo in
 * the middle, "all the lotuses coming together into the logo". Seven copies of
 * the real lotus (public/brand/mitra-lotus-lines.svg) start scattered and
 * faint, sweep into one place and become the solid mark (mitra-lotus.svg);
 * then the wordmark slides out of it (mitra-logo.svg). No shape is redrawn:
 * every frame is the owner's own artwork.
 *
 * Then, as the page scrolls, the logo flies up into the top bar's corner and
 * stays there as the bar's logo (nav.tsx), so the bar is made of Mitra's own
 * moment. Any scroll or key while the opening plays speeds it to its end.
 *
 * The lockup is 517 × 134 and its lotus starts at x = 319, so the lotus alone
 * is centred by moving the lockup left by (319 + 99) / 517 − 0.5 = 30.85%.
 */

const GHOSTS = 7;
const CENTRE_SHIFT = "-30.85%";
const SKIP_KEYS = new Set([" ", "PageDown", "ArrowDown", "End"]);

export function Opening() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The bundle has arrived: keep the held layout (page.tsx drops it if
    // this never runs, so a failed script can't leave the page black).
    document.documentElement.classList.add("home-js", "home-live");
    const el = root.current;
    if (!el) return;
    const full = document.documentElement.dataset.motion === "full";
    const lockup = el.querySelector<HTMLElement>(".m-lockup");
    const inner = el.querySelector<HTMLElement>(".m-lockup-inner");
    const word = el.querySelector<HTMLElement>(".m-word");
    const lotus = el.querySelector<HTMLElement>(".m-lotus");
    const ghosts = gsap.utils.toArray<HTMLElement>(el.querySelectorAll(".m-ghost"));
    const cue = el.querySelector<HTMLElement>(".m-cue");
    const pill = document.querySelector<HTMLElement>(".m-nav-pill");
    const mark = document.querySelector<HTMLElement>(".m-nav-mark");
    if (!lockup || !inner || !word || !lotus || !cue || !pill || !mark) return;

    if (!full) return;

    const ctx = gsap.context(() => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Each copy starts inside the screen, never past its edge: anything
      // beyond it let a phone pan the page sideways during the opening.
      // (home.css already holds the lotus centred, as the copies meet on it.)
      const box = ghosts[0]?.getBoundingClientRect();
      ghosts.forEach((ghost, i) => {
        const angle = (i / GHOSTS) * Math.PI * 2 - Math.PI / 2 + 0.35;
        const reach = 0.75 + (i % 3) * 0.14;
        const scale = 0.55 + ((i * 37) % 10) / 10;
        // Half the copy's turned size, and where its centre sits on screen.
        const half = box ? (Math.max(box.width, box.height) * scale * 1.2) / 2 : 0;
        const cx = box ? box.left + box.width / 2 : w / 2;
        const cy = box ? box.top + box.height / 2 : h / 2;
        gsap.set(ghost, {
          x: gsap.utils.clamp(half + 8 - cx, w - half - 8 - cx, Math.cos(angle) * w * 0.44 * reach),
          y: gsap.utils.clamp(half + 8 - cy, h - half - 8 - cy, Math.sin(angle) * h * 0.38 * reach),
          scale,
          rotation: ((i * 53) % 60) - 30,
          opacity: 0,
        });
      });
      gsap.set(inner, { x: CENTRE_SHIFT });
      gsap.set(word, { clipPath: "inset(0% 38% 0% 62%)" });
      gsap.set(lotus, { opacity: 0, scale: 0.94 });
      gsap.set(cue, { scaleY: 0 });

      const tl = gsap.timeline({ delay: 0.1 });
      tl.to(ghosts, { opacity: 0.75, duration: 0.7, ease: "power1.out", stagger: 0.07 })
        .to(ghosts, { x: 0, y: 0, scale: 1, rotation: 0, duration: 2.1, ease: "power4.inOut", stagger: 0.06 }, 0.15)
        .to(lotus, { opacity: 1, scale: 1, duration: 0.9, ease: "power2.out" }, 2.05)
        .to(ghosts, { opacity: 0, duration: 0.7, ease: "power1.in" }, 2.15)
        .to(inner, { x: 0, duration: 1.25, ease: "power3.inOut" }, 2.85)
        .to(word, { clipPath: "inset(0% 38% 0% 0%)", duration: 1.25, ease: "power3.inOut" }, 2.85)
        .to(pill, { opacity: 1, duration: 0.8, ease: "expo.out" }, 3.6)
        .to(cue, { scaleY: 1, duration: 0.6, ease: "expo.out" }, 3.9);

      // A reload partway down the page: no opening, straight to the end.
      if (window.scrollY > 0) tl.progress(1);

      // Let people cut it short: the first scroll or key plays the rest fast.
      const hurry = (e: Event) => {
        if (e instanceof KeyboardEvent && !SKIP_KEYS.has(e.key)) return;
        if (tl.isActive()) tl.timeScale(5);
        off();
      };
      const off = () => {
        window.removeEventListener("wheel", hurry);
        window.removeEventListener("touchmove", hurry);
        window.removeEventListener("keydown", hurry);
      };
      window.addEventListener("wheel", hurry, { passive: true });
      window.addEventListener("touchmove", hurry, { passive: true });
      window.addEventListener("keydown", hurry);

      // The scroll line leaves at the first bit of scrolling.
      ScrollTrigger.create({
        start: 8,
        end: "max",
        onEnter: () => {
          // Scrolled some other way (the scroll bar, a link): finish quickly too.
          if (tl.isActive()) tl.timeScale(5);
          gsap.to(cue, { opacity: 0, duration: 0.24, ease: "power1.in", overwrite: "auto" });
        },
        onLeaveBack: () => gsap.to(cue, { opacity: 1, duration: 0.24, ease: "power1.out", overwrite: "auto" }),
      });

      // The dock: from the middle of the screen to the bar's logo, over the
      // first half screen of scrolling. Measured from layout, not from the
      // transformed box, so a resize mid-way lands it exactly again.
      const rest = () => ({ left: lockup.offsetLeft, top: lockup.offsetTop, width: lockup.offsetWidth });
      const slot = () => mark.getBoundingClientRect();
      // Once it has landed, the bar's own logo takes over: same place, same
      // size, but drawn at its real size, so it stays sharp.
      const land = (landed: boolean) => {
        lockup.style.visibility = landed ? "hidden" : "";
        mark.style.opacity = landed ? "1" : "";
      };
      let settled = window.scrollY < el.offsetHeight * 0.5;
      if (!settled) land(true);
      gsap.to(lockup, {
        x: () => slot().left - rest().left,
        y: () => slot().top - rest().top,
        scale: () => slot().width / rest().width,
        ease: "none",
        onUpdate() {
          const p = this.progress();
          // Arrived partway down the page: stay landed rather than fly the
          // big logo across the content while the scrub catches up.
          if (!settled) { if (p < 0.999) return; settled = true; }
          land(p > 0.999);
        },
        scrollTrigger: {
          trigger: el,
          start: "top top",
          end: () => `+=${Math.round(el.offsetHeight * 0.5)}`,
          // Tied straight to the scroll, so the logo moves with the finger
          // instead of easing along behind it.
          scrub: true,
          invalidateOnRefresh: true,
          // Its own layer only while it moves: smooth on the way, and once
          // it lands the bar's own sharp logo takes over (land()).
          onToggle: (self) => { lockup.style.willChange = self.isActive ? "transform" : ""; },
        },
      });

      return off;
    }, el);

    return () => {
      ctx.revert();
      lockup.style.visibility = "";
      lockup.style.willChange = "";
      mark.style.opacity = "";
    };
  }, []);

  return (
    <div className="m-opening" ref={root} aria-hidden="true">
      <div className="m-lockup">
        <div className="m-lockup-inner">
          <span className="m-word" />
          <span className="m-lotus-slot">
            {Array.from({ length: GHOSTS }, (_, i) => <span key={i} className="m-ghost" />)}
            <span className="m-lotus" />
          </span>
        </div>
      </div>
      <span className="m-cue" />
    </div>
  );
}
