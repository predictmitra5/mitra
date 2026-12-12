import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { MarketCard } from "@/components/home/market-card";
import { Motion } from "@/components/home/motion";
import { SiteNav } from "@/components/home/nav";
import { Opening } from "@/components/home/opening";
import { Stage } from "@/components/home/stage";
import { Trio } from "@/components/home/trio";
import { PIXEL } from "@/content/showcase";
import { app } from "@/lib/links";
import "./home.css";

/*
 * Mitra's home page (DECISIONS.md 2026-12-02: "i want it to be what happens
 * when u do mitra.market"). Black, taking Apple's way of showing a product,
 * one line with the thing itself in the middle of the screen, as inspiration
 * rather than as a copy ("you cant just blatantly copy apple … i literally
 * have cards on the app that have actual images, so use that"). The thing in
 * the middle is the app's own market card with its real photo. Its words stay
 * currency-neutral and its examples are the app's fictional demo
 * (2026-10-20, 2026-10-21). The look is in DESIGN.md section 23.
 */

export const metadata: Metadata = {
  title: "Mitra · A prediction market for startups",
  description: "Mitra is a prediction market for startups. Watch founders show what they’re building, then call what happens next.",
  openGraph: {
    title: "Mitra",
    description: "A prediction market for startups.",
    type: "website",
  },
};

// Before the first paint: script is on (so the held stage and the opening
// can set up without a jump; if the bundle hasn't run within four seconds,
// the page falls back to its plain layout), and whether this device draws San Francisco
// (its letter-spacing is set per size, as Apple's guidelines give it; other
// devices get Geist with its own spacing).
const PREPAINT = `(function(){try{var d=document.documentElement;d.classList.add("home-js");setTimeout(function(){if(!d.classList.contains("home-live"))d.classList.remove("home-js")},4000);var p=(navigator.userAgentData&&navigator.userAgentData.platform)||navigator.platform||"";if(/Mac|iPhone|iPad|iPod|macOS|iOS/i.test(p))d.dataset.type="sf"}catch(e){}})()`;

export default function Home() {
  return (
    <div className="home" id="top">
      <script dangerouslySetInnerHTML={{ __html: PREPAINT }} />
      <a className="m-skip" href="#content">Skip to content</a>
      <SiteNav />

      <main id="content">
        <Opening />
        <Stage />
        <Trio />

        <section className="m-section m-founders" id="founders" aria-labelledby="founders-title">
          <h2 id="founders-title" className="m-heading" data-v-reveal="">Building something?</h2>
          <p className="m-lead m-under" data-v-reveal="" data-v-delay="0.08">Post short videos of what you&rsquo;re building.</p>
          <div className="m-founders-card" data-v-reveal="" data-v-delay="0.16">
            <div data-v-play="">
              <MarketCard card={PIXEL} variant="video" glow sizes="(max-width: 734px) calc(100vw - 48px), 696px" />
            </div>
          </div>
          <a className="m-link" href={app("/create")} data-v-reveal="" data-v-delay="0.24">
            Start a founder page<ArrowRight aria-hidden="true" strokeWidth={2} />
          </a>
        </section>

        <section className="m-section m-close" aria-labelledby="close-title">
          <h2 id="close-title" className="m-display" data-v-reveal="">Make your first call.</h2>
          <a className="m-pill m-pill-large" href={app()} data-v-reveal="" data-v-delay="0.08">Open Mitra</a>
        </section>
      </main>

      <footer className="m-footer">
        <p>The startups, founders and markets on this page are fictional.</p>
        <p>&copy; 2026 Mitra &middot; <a className="m-footer-link" href={app("/privacy")}>Privacy</a></p>
      </footer>

      <Motion />
    </div>
  );
}
