import type { Metadata } from "next";
import { LotusMark } from "@/components/logo";
import { Thumb } from "@/components/thumb";
import { V2Highlights } from "@/components/v2/highlights";
import { V2Motion, Words } from "@/components/v2/motion";
import { V2Opening } from "@/components/v2/opening";
import { V2Walkthrough } from "@/components/v2/walkthrough";
import { EXAMPLES } from "@/content/examples";
import { app } from "@/lib/links";
import "./v2.css";

/*
 * An Apple-style example of the website, in black (DECISIONS.md 2026-12-02):
 * the logo forms in the middle, one sentence says what Mitra is, then the
 * highlights, a centred walkthrough and the way in. Kept beside the current
 * home page so the two can be compared; not indexed.
 */

export const metadata: Metadata = {
  title: "Mitra · A prediction market for startups",
  description: "Mitra is a prediction market for startups.",
  robots: { index: false, follow: false },
};

const pulsewell = EXAMPLES.find((e) => e.key === "pulsewell") ?? EXAMPLES[0];

export default function V2() {
  return (
    <div className="v2">
      <nav className="v2-nav" aria-label="Mitra">
        <div className="v2-nav-inner">
          <a className="v2-nav-name" href="#top">Mitra</a>
          <div className="v2-nav-links">
            <a href="#how">How it works</a>
            <a href="#founders">For founders</a>
            <a className="v2-pill is-small" href={app()}>Open Mitra</a>
          </div>
        </div>
      </nav>

      <main id="top">
        <section className="v2-section v2-hero">
          <V2Opening />
        </section>

        <section className="v2-section v2-statement">
          <p className="v2-display" data-v-words>
            <Words text="Mitra is a prediction market for startups." />
          </p>
          <p className="v2-copy" data-v-reveal>
            Founders show what they&rsquo;re building. <strong>You call what happens next.</strong>
          </p>
        </section>

        <section className="v2-section v2-highlights">
          <h2 className="v2-headline" data-v-reveal>Get the highlights.</h2>
          <div data-v-reveal>
            <V2Highlights />
          </div>
        </section>

        <section className="v2-section v2-how" id="how">
          <p className="v2-eyebrow" data-v-reveal>How it works</p>
          <h2 className="v2-display" data-v-reveal data-v-delay="0.08">Four steps. That&rsquo;s it.</h2>
          <V2Walkthrough />
        </section>

        <section className="v2-section v2-statement">
          <p className="v2-display" data-v-words>
            <Words text="A pitch is easy. A milestone is proof." />
          </p>
        </section>

        <section className="v2-section v2-founders" id="founders">
          <p className="v2-eyebrow" data-v-reveal>For founders</p>
          <h2 className="v2-display" data-v-reveal data-v-delay="0.08">Your story. Your track record.</h2>
          <p className="v2-copy" data-v-reveal data-v-delay="0.16">
            Post short videos. Suggest a milestone you&rsquo;re chasing. <strong>Mitra writes the market.</strong>
          </p>
          <a className="v2-link" href={app("/create")} data-v-reveal data-v-delay="0.24">Start a founder page</a>
          <div className="v2-founders-art" data-v-zoom>
            <Thumb example={pulsewell} />
          </div>
        </section>

        <section className="v2-section v2-closing">
          <div data-v-reveal><LotusMark className="v2-closing-lotus" /></div>
          <h2 className="v2-headline" data-v-reveal data-v-delay="0.08">Get to know Mitra.</h2>
          <a className="v2-pill" href={app()} data-v-reveal data-v-delay="0.16">Open Mitra</a>
        </section>
      </main>

      <footer className="v2-footer">
        <p>The startups, founders and markets on this page are fictional examples.</p>
        <p>&copy; 2026 Mitra</p>
      </footer>

      <V2Motion />
    </div>
  );
}
