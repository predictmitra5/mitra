"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/*
 * Page-wide motion for the Apple-style example: copy rises and fades in once
 * as it arrives ([data-v-reveal]); statements light up word by word with the
 * scroll ([data-v-words]); pictures grow into place ([data-v-zoom]). Plain
 * browser scrolling, as on apple.com. With reduced motion nothing moves and
 * everything is shown.
 */

export function V2Motion() {
  useEffect(() => {
    if (document.documentElement.dataset.motion !== "full") return;

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-v-reveal]").forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 40 },
          {
            opacity: 1,
            y: 0,
            duration: 1.2,
            ease: "power3.out",
            delay: Number(el.dataset.vDelay ?? 0),
            scrollTrigger: { trigger: el, start: "top 88%", once: true },
          },
        );
      });

      gsap.utils.toArray<HTMLElement>("[data-v-words]").forEach((el) => {
        const words = el.querySelectorAll(".v2-w");
        gsap.to(words, {
          color: "#f5f5f7",
          ease: "none",
          stagger: 0.12,
          scrollTrigger: { trigger: el, start: "top 78%", end: "bottom 42%", scrub: 0.6 },
        });
      });

      gsap.utils.toArray<HTMLElement>("[data-v-zoom]").forEach((el) => {
        gsap.fromTo(
          el,
          { scale: 0.86, opacity: 0.35 },
          { scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 95%", end: "center 55%", scrub: 0.6 } },
        );
      });
    });

    return () => ctx.revert();
  }, []);

  return null;
}

/** A statement split into words so it can light up one word at a time. */
export function Words({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((word, i) => (
        <span key={i} className="v2-w">
          {word}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </>
  );
}
