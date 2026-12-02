"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MarketCard } from "@/components/home/market-card";
import { NEXA } from "@/content/showcase";

gsap.registerPlugin(ScrollTrigger);

/*
 * The centre of the page: one real Mitra card in the middle of the screen,
 * with one line above it, the way Apple shows a product (the owner,
 * 2026-12-02: "i like how apple has the stuff in the middle of their screen
 * when they show the product"). The screen holds still while the page
 * scrolls; the line becomes each step's title and the same card plays out its
 * market: the founder's video, the question and its rules, the call, the
 * settled answer. It never moves between steps.
 *
 * Scrolling is the browser's own: nothing snaps or takes over. The steps
 * change at fixed points of the scroll (in screen heights, below); the photo's
 * slow push and the video's progress follow the scroll itself, so nothing
 * runs on a timer. The four bars under the card jump to a step.
 *
 * When the stage can't fit (a short window, very large text, no JavaScript)
 * it is shown as an ordinary section instead: the line, the card, and the
 * four steps as text.
 */

const STEPS = [
  { title: "Watch the founder.", lead: "Short videos of what they’re building." },
  { title: "Read the question.", lead: "One milestone, decided by someone else." },
  { title: "Make your call.", lead: "Yes or No." },
  { title: "See how it ends.", lead: "Settled from a named source." },
];

/** Screen heights of scrolling after the stage reaches the top. */
const LENGTH = 380;
const STARTS = [64, 140, 210, 280];
const MIDDLES = [102, 175, 245, 315];
const SLACK = 2;

function stepAt(u: number, previous: number) {
  const raw = STARTS.filter((start) => u >= start).length;
  if (raw === previous) return raw;
  // Near a boundary, keep the step already showing, so it never flickers.
  const edge = raw > previous ? STARTS[raw - 1] : STARTS[raw];
  return Math.abs(u - edge) < SLACK ? (raw > previous ? raw - 1 : raw + 1) : raw;
}

export function Stage() {
  const wrap = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const full = document.documentElement.dataset.motion === "full";
    const grid = el.querySelector<HTMLElement>(".m-stage-grid")!;
    const slot = el.querySelector<HTMLElement>(".m-slot")!;
    const h1 = el.querySelector<HTMLElement>(".m-h1")!;
    const figure = el.querySelector<HTMLElement>(".m-figure")!;
    const bars = el.querySelector<HTMLElement>(".m-bars")!;
    const zoom = figure.querySelector<HTMLElement>(".mc-zoom");
    const fill = figure.querySelector<HTMLElement>(".mc-bar i");

    let ctx: gsap.Context | null = null;
    let current = 0;
    let isStill: boolean | null = null;

    // Whether the stage fits this window as a held screen.
    const fits = () => {
      el.classList.remove("is-static");
      const phone = window.innerWidth <= 734;
      const style = getComputedStyle(grid);
      const room = grid.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      const m = (node: HTMLElement) => parseFloat(getComputedStyle(node).marginTop);
      // The steps' screen (title, card, bars) and the opening line's screen
      // (the line over the card) must both fit.
      const need = m(figure) + figure.offsetHeight + Math.max(slot.offsetHeight + m(bars) + bars.offsetHeight, full ? h1.offsetHeight : 0);
      const wide = figure.offsetWidth >= (phone ? 280 : 360);
      // At very large text the rules would spill out of the photo.
      const rules = el.querySelector<HTMLElement>(".mc-rules");
      const ruled = !rules || (rules.scrollHeight <= rules.clientHeight + 1 && rules.scrollWidth <= rules.clientWidth + 1);
      return window.innerHeight >= 480 && wide && ruled && need <= room + 1;
    };

    const build = () => {
      ctx?.revert();
      ctx = gsap.context(() => {
        ScrollTrigger.create({
          trigger: el,
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => {
            const next = stepAt(self.progress * LENGTH, current);
            if (next !== current) { current = next; setStep(next); }
          },
          onLeaveBack: () => { current = 0; setStep(0); },
        });

        if (!full) return;
        // While the opening line is above it, the card sits lower by how much
        // taller the line is than a step's title; the line rises by up to half
        // of that, so the pair stays centred (never into the top bar's room).
        const delta = () => Math.max(0, h1.offsetHeight - slot.offsetHeight);
        const lift = () => Math.max(0, Math.min(delta() / 2, slot.offsetTop - parseFloat(getComputedStyle(grid).paddingTop)));

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: el, start: "top top", end: "bottom bottom", scrub: 0.4, invalidateOnRefresh: true },
        });
        tl.fromTo(h1, { opacity: 1, y: () => -lift() }, { opacity: 0, y: () => -lift() - 16, duration: 30 }, 30)
          .fromTo(figure, { y: () => delta() - lift() }, { y: 0, duration: 40 }, 30)
          .fromTo(bars, { autoAlpha: 0 }, { autoAlpha: 1, duration: 20 }, 50);
        if (zoom) tl.fromTo(zoom, { scale: 1 }, { scale: 1.04, duration: 66 }, 70).to(zoom, { scale: 1, duration: 10 }, 140);
        if (fill) tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: 66 }, 70);
        tl.set({}, {}, LENGTH);
      }, el);
    };

    const decide = () => {
      const next = !fits();
      el.classList.toggle("is-static", next);
      if (next === isStill) return false;
      isStill = next;
      setStill(next);
      if (next) {
        ctx?.revert();
        ctx = null;
        current = 0;
        setStep(0);
      } else {
        build();
      }
      return true;
    };

    ScrollTrigger.config({ ignoreMobileResize: true });
    decide();
    ScrollTrigger.refresh();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let timer = 0;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const onResize = () => {
      // Phones resize the window as their address bar slides; ignore that.
      if (coarse && window.innerWidth === width && Math.abs(window.innerHeight - height) < 120) return;
      width = window.innerWidth;
      height = window.innerHeight;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { if (decide()) ScrollTrigger.refresh(); }, 150);
    };
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
      ctx?.revert();
    };
  }, []);

  const jump = (i: number) => {
    const el = wrap.current;
    const stage = el?.querySelector<HTMLElement>(".m-stage");
    if (!el || !stage) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const reduce = document.documentElement.dataset.motion !== "full";
    window.scrollTo({ top: top + (stage.offsetHeight / 100) * MIDDLES[i], behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section className="m-stagewrap" id="how" ref={wrap} data-step={step} aria-labelledby="statement" style={{ "--length": LENGTH } as CSSProperties}>
      <div className="m-stage">
        <div className="m-stage-grid">
          <div className="m-slot" data-v-reveal="">
            <h1 id="statement" className="m-display m-h1">Mitra is a prediction market for startups.</h1>
            {STEPS.map((s, i) => (
              <div key={s.title} className="m-step" data-i={i + 1} aria-hidden="true">
                <p className="m-title">{s.title}</p>
                <p className="m-lead">{s.lead}</p>
              </div>
            ))}
          </div>

          <div className="m-figure">
            <div className="m-figure-in" data-v-reveal="" data-v-delay="0.08">
              <MarketCard card={NEXA} variant="stage" glow preload sizes="(max-width: 734px) calc(100vw - 48px), 536px" />
            </div>
          </div>

          <div className="m-bars" inert={still}>
            {STEPS.map((s, i) => (
              <button
                key={s.title}
                type="button"
                className="m-bar"
                data-on={step >= i + 1 ? "true" : "false"}
                aria-current={step === i + 1 ? "step" : undefined}
                aria-label={`Step ${i + 1} of ${STEPS.length}: ${s.title.replace(/\.$/, "")}`}
                onClick={() => jump(i)}
              />
            ))}
          </div>
        </div>
      </div>

      <h2 className="sr-only">How it works</h2>
      <ol className="m-steps-text">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <h3 className="m-title">{s.title}</h3>
            <p className="m-lead">{s.lead}</p>
            {i === 1 && NEXA.rules ? (
              <dl className="m-steps-rules">
                {NEXA.rules.map((r) => (
                  <div key={r.label}><dt>{r.label}</dt> <dd>{r.value}</dd></div>
                ))}
              </dl>
            ) : null}
          </li>
        ))}
      </ol>
      <p className="sr-only" aria-live="polite">
        {step > 0 && !still ? `Step ${step} of ${STEPS.length}: ${STEPS[step - 1].title}` : ""}
      </p>
    </section>
  );
}
