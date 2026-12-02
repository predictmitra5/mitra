import Image from "next/image";
import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import type { ShowcaseCard } from "@/content/showcase";

/*
 * The app's market card (src/app/components/home/grid-card.tsx), as the
 * website shows it: the real 16:9 photo with the Demo label and the video's
 * length, the founder's initials, the question and "Startup · Founder", then
 * Yes and No. No chance, sparkline, volume or price (DECISIONS.md
 * 2026-10-20). On the black page it sits on the app's card colour, lit from
 * behind by a soft copy of its own photo (the app's hover glow, 2026-11-16).
 *
 * The Yes and No here are pictures of buttons, not buttons: nothing on the
 * website trades. The stage card carries every state of the walkthrough at
 * once (subtitle, progress, rules, the call, the settled bar); home.css shows
 * the one the walkthrough's data-step names.
 */

type Props = {
  card: ShowcaseCard;
  variant: "stage" | "trio" | "video";
  /** Draw the soft glow behind it. */
  glow?: boolean;
  /** The image to load first on the page. */
  preload?: boolean;
  sizes: string;
  /** Sets the wrapping element: an article in a list of markets. */
  as?: "figure" | "article";
  className?: string;
  style?: CSSProperties;
};

export function MarketCard({ card, variant, glow = false, preload = false, sizes, as = "figure", className, style }: Props) {
  const Tag = as;
  const Caption = as === "figure" ? "figcaption" : "div";
  const titleId = `mc-${card.key}-${variant}-title`;
  const showActions = variant !== "video";

  return (
    <Tag
      className={`mc${className ? ` ${className}` : ""}`}
      data-variant={variant}
      aria-labelledby={as === "article" ? titleId : undefined}
      style={{ "--face-hue": card.hue, ...style } as CSSProperties}
    >
      {glow ? (
        <div className="mc-glow" aria-hidden="true">
          <Image src={card.photo} alt="" width={64} height={36} sizes="64px" />
        </div>
      ) : null}

      <div className="mc-body">
        <div className={`mc-photo${card.dim ? " is-dim" : ""}`}>
          <div className="mc-zoom">
            <Image
              src={card.photo}
              alt={card.alt}
              width={1280}
              height={720}
              sizes={sizes}
              preload={preload}
              loading={preload ? undefined : "lazy"}
            />
          </div>
          <span className="mc-chip mc-demo" aria-hidden="true">Demo</span>
          {variant !== "video" ? <span className="mc-chip mc-dur" aria-hidden="true">{card.duration}</span> : null}
          {card.caption && variant !== "trio" ? (
            <p className="mc-caption" aria-hidden="true">{card.caption}</p>
          ) : null}
          {variant !== "trio" ? <span className="mc-bar" aria-hidden="true"><i /></span> : null}
          {card.rules && variant === "stage" ? (
            <dl className="mc-rules" aria-hidden="true">
              {card.rules.map((rule, i) => (
                <div key={rule.label} style={{ "--i": i } as CSSProperties}>
                  <dt>{rule.label}</dt>
                  <dd>{rule.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
        </div>

        <Caption className="mc-info">
          <span className="mc-face" aria-hidden="true">{card.initials}</span>
          <span className="mc-text">
            <span className="mc-title" id={titleId}>{card.title}</span>
            <span className="mc-meta">{card.startup} &middot; {card.founder}</span>
            {variant === "stage" && card.judge ? (
              <span className="mc-meta mc-meta-settled" aria-hidden="true">Settled by {card.judge.replace(/^The /, "the ")}</span>
            ) : null}
            {variant === "trio" && card.judge ? (
              <span className="mc-judge">Decided by <b>{card.judge}</b></span>
            ) : null}
          </span>
        </Caption>

        {showActions ? (
          <div className="mc-actions" aria-hidden="true">
            <span className="mc-btn mc-yes">
              {variant === "stage" ? <span className="mc-check"><Check strokeWidth={2.5} /></span> : null}
              Yes
            </span>
            <span className="mc-btn mc-no">No</span>
            {variant === "stage" ? (
              <span className="mc-btn mc-settle"><Check strokeWidth={2.5} />Settled: Yes</span>
            ) : null}
          </div>
        ) : null}
      </div>
    </Tag>
  );
}
