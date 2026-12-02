"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/*
 * Page-wide motion for the home page. Headings, lines and cards rise a little
 * and fade in once as they arrive ([data-v-reveal]; the curve and timing are
 * in home.css). A founder's video card "plays" with the scroll
 * ([data-v-play]): its photo pushes in slowly and its progress bar fills,
 * following the scroll rather than a timer. Plain browser scrolling. With
 * reduced motion everything is simply shown.
 */

export function Motion() {
  useEffect(() => {
    if (document.documentElement.dataset.motion !== "full") return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-v-reveal]").forEach((el) => {
        ScrollTrigger.create({ trigger: el, start: "top 85%", once: true, onEnter: () => el.classList.add("is-in") });
      });

      gsap.utils.toArray<HTMLElement>("[data-v-play]").forEach((el) => {
        const trigger = { trigger: el, start: "top 80%", end: "bottom 20%", scrub: 0.4 };
        const zoom = el.querySelector(".mc-zoom");
        const fill = el.querySelector(".mc-bar i");
        if (zoom) gsap.fromTo(zoom, { scale: 1 }, { scale: 1.04, ease: "none", scrollTrigger: trigger });
        if (fill) gsap.fromTo(fill, { scaleX: 0 }, { scaleX: 1, ease: "none", scrollTrigger: trigger });
      });
    });

    return () => ctx.revert();
  }, []);

  return null;
}
