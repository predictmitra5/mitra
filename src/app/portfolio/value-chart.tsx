"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { usd } from "@/modules/exchange/format";

/*
 * The account's value over time, as Robinhood's portfolio overview draws it
 * (DECISIONS.md 2026-12-01): the value large with its change, one line over a
 * soft fill (green when the range is up, red when down), dotted gridlines with
 * values on the right, a dot at the end and the ranges underneath. Pointing at
 * the line, or the arrow keys, puts that moment's value and date in the
 * headline. Placed by percentage like the market chart (price-chart.tsx), so it
 * is right at any width from the first paint.
 */

export type ValuePoint = { at: number; cents: number };
const RANGES = [
  { key: "1W", words: "Past week" },
  { key: "1M", words: "Past month" },
  { key: "3M", words: "Past 3 months" },
  { key: "YTD", words: "Year to date" },
  { key: "1Y", words: "Past year" },
  { key: "ALL", words: "All time" },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const compact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });

/** Three or four round gridline values that cover the data. */
export function ticks(min: number, max: number): number[] {
  const span = Math.max(max - min, Math.max(1, Math.abs(max)) * 0.01);
  const raw = span / 3;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow);
  const out = [Math.floor(min / step) * step];
  while (out[out.length - 1] < max || out.length < 2) out.push(out[out.length - 1] + step);
  return out;
}

function when(at: number, range: RangeKey) {
  return new Date(at).toLocaleString("en-US", range === "1W" ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", year: "numeric" });
}

export function ValueChart({ history }: { history: Record<RangeKey, ValuePoint[]> }) {
  const [range, setRange] = useState<RangeKey>("1W");
  const [hover, setHover] = useState<number | null>(null);
  const gradient = useId();
  const points = history[range];
  const first = points[0],
    last = points[points.length - 1];
  const shown = hover === null ? last : points[hover];
  const change = shown.cents - first.cents;
  const up = last.cents >= first.cents;
  const pct = first.cents ? (change / first.cents) * 100 : 0;

  const values = points.map((p) => p.cents);
  const grid = ticks(Math.min(...values), Math.max(...values));
  const lo = grid[0],
    hi = grid[grid.length - 1];
  const t0 = first.at,
    t1 = Math.max(last.at, t0 + 1);
  const x = (at: number) => ((at - t0) / (t1 - t0)) * 100;
  const y = (cents: number) => (hi === lo ? 50 : (1 - (cents - lo) / (hi - lo)) * 100);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.at).toFixed(3)},${y(p.cents).toFixed(3)}`).join("");
  const area = `${line}L100,100L0,100Z`;
  const words = RANGES.find((r) => r.key === range)!.words;

  function pick(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const at = t0 + ((event.clientX - box.left) / box.width) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(points[i].at - at) < Math.abs(points[best].at - at)) best = i;
    setHover(best);
  }
  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const from = hover ?? points.length - 1;
    setHover(Math.max(0, Math.min(points.length - 1, from + (event.key === "ArrowLeft" ? -1 : 1))));
  }

  return (
    <section className={`value-chart${up ? "" : " value-chart-down"}`} aria-labelledby="portfolio-title">
      <h1 id="portfolio-title">Portfolio</h1>
      <p className="value-now" aria-live="polite">
        {usd(shown.cents)}
      </p>
      <p className={`value-change ${change >= 0 ? "is-up" : "is-down"}`}>
        <span aria-hidden="true">{change >= 0 ? "▲" : "▼"}</span> {usd(Math.abs(change))} ({Math.abs(pct).toFixed(2)}%)
        <span className="value-when">{hover === null ? words : when(shown.at, range)}</span>
      </p>
      <div className="value-plot-wrap">
        <div
          className="value-plot"
          tabIndex={0}
          role="img"
          aria-label={`Account value, ${words.toLowerCase()}: from ${usd(first.cents)} to ${usd(last.cents)}. Use the arrow keys to read values.`}
          onPointerMove={pick}
          onPointerDown={pick}
          onPointerLeave={() => setHover(null)}
          onKeyDown={key}
          onBlur={() => setHover(null)}
        >
          {grid.map((v) => (
            <span key={v} className="value-grid" style={{ top: `${y(v)}%` }}>
              <span className="value-grid-label">{compact.format(v / 100)}</span>
            </span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--series)" stopOpacity="0.32" />
                <stop offset="100%" stopColor="var(--series)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={area} fill={`url(#${gradient})`} />
            <path d={line} fill="none" stroke="var(--series)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
          {hover !== null && <span className="value-cross" style={{ left: `${x(shown.at)}%` }} aria-hidden="true" />}
          <span className="value-dot" style={{ left: `${x(shown.at)}%`, top: `${y(shown.cents)}%` }} aria-hidden="true" />
        </div>
      </div>
      <div className="value-ranges" role="group" aria-label="Time range">
        {RANGES.map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={range === r.key}
            onClick={() => {
              setRange(r.key);
              setHover(null);
            }}
          >
            {r.key}
          </button>
        ))}
      </div>
      <table className="sr-only">
        <caption>Account value, {words.toLowerCase()}</caption>
        <tbody>
          {points.map((p, i) => (
            <tr key={i}>
              <th scope="row">{when(p.at, range)}</th>
              <td>{usd(p.cents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
