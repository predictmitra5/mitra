"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Check, Play } from "lucide-react";
import { Thumb } from "@/components/thumb";
import { EXAMPLES } from "@/content/examples";

gsap.registerPlugin(ScrollTrigger);

/*
 * The walkthrough, centred: the screen holds still while the page scrolls
 * through four steps, and one window in the middle changes with each. It
 * plays Nexa Robotics' fictional demo market (DESIGN.md section 18), from
 * Noah's line to the settled answer. No prices, chances or volumes, so the
 * words stay currency-neutral (DECISIONS.md 2026-10-20).
 */

const nexa = EXAMPLES.find((e) => e.key === "nexa") ?? EXAMPLES[0];

const STEPS = [
  { title: "Watch a founder.", sub: "Noah shares what Nexa Robotics is going for next." },
  { title: "Read the question.", sub: "One milestone. One date. Rules written first." },
  { title: "Make your call.", sub: "Yes or No." },
  { title: "See how it ends.", sub: "Mitra checks the named source and settles it." },
];

export function V2Walkthrough() {
  const root = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => setStep(Math.min(STEPS.length - 1, Math.floor(self.progress * STEPS.length))),
    });
    return () => st.kill();
  }, []);

  return (
    <div className="v2-walk" ref={root} style={{ "--steps": STEPS.length } as CSSProperties}>
      <div className="v2-walk-pin">
        <div className="v2-walk-copy" aria-live="polite">
          {STEPS.map((s, i) => (
            <div key={i} className="v2-walk-step" data-on={i === step ? "true" : "false"} aria-hidden={i !== step}>
              <span className="v2-walk-num">{i + 1}</span>
              <h3 className="v2-walk-title">{s.title}</h3>
              <p className="v2-walk-sub">{s.sub}</p>
            </div>
          ))}
        </div>

        <div className="v2-device" data-step={step} aria-hidden="true">
          {/* 1. The founder's video */}
          <div className="v2-scene v2-scene-video" data-on={step === 0 ? "true" : "false"}>
            <div className="v2-video">
              <Thumb example={nexa} bar={false} />
              <span className="v2-video-play"><Play fill="currentColor" strokeWidth={0} /></span>
              <p className="v2-video-caption">&ldquo;We&rsquo;re entering the Open Automation Prize next year.&rdquo;</p>
              <span className="v2-video-bar"><i /></span>
            </div>
          </div>

          {/* 2. The market's question */}
          <div className="v2-scene v2-scene-question" data-on={step === 1 ? "true" : "false"}>
            <p className="v2-q-kicker">Robotics · Nexa Robotics</p>
            <p className="v2-q-title">{nexa.question}</p>
            <div className="v2-q-rules">
              <span><b>Yes</b> if Nexa Robotics is named a winner.</span>
              <span><b>Source</b> The prize&rsquo;s published winners.</span>
              <span><b>Closes</b> {nexa.closes}</span>
            </div>
          </div>

          {/* 3. Calling it */}
          <div className="v2-scene v2-scene-call" data-on={step === 2 ? "true" : "false"}>
            <p className="v2-q-title is-small">{nexa.question}</p>
            <div className="v2-call">
              <span className="v2-call-btn is-yes">Yes</span>
              <span className="v2-call-btn is-no">No</span>
            </div>
            <p className="v2-call-note">You called Yes.</p>
          </div>

          {/* 4. Settled */}
          <div className="v2-scene v2-scene-settled" data-on={step === 3 ? "true" : "false"}>
            <span className="v2-settled-badge"><Check strokeWidth={2.4} /></span>
            <p className="v2-settled-title">Settled: Yes</p>
            <p className="v2-settled-source">From the Open Automation Prize&rsquo;s published winners.</p>
          </div>

          <span className="v2-device-demo">Fictional demo market</span>
        </div>

        <div className="v2-walk-dashes" aria-hidden="true">
          {STEPS.map((_, i) => <i key={i} data-on={i <= step ? "true" : "false"} />)}
        </div>
      </div>
    </div>
  );
}
