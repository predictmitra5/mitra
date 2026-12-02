import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { StartupThumb } from "@/app/components/startup/thumb";
import type { VideoCardData } from "@/app/components/feed/video-data";
import { ReferralCard } from "@/app/components/play/referral-card";
import type { readFollowing } from "@/modules/social/service";
import { usd } from "@/modules/exchange/format";
import type { Outcome, Direction } from "@/modules/exchange/engine";
import type { Portfolio } from "@/modules/play/portfolio";
import { CancelOrder } from "./cancel-order";
import { ValueChart } from "./value-chart";

/*
 * The portfolio as Robinhood's portfolio overview (DECISIONS.md 2026-12-01):
 * the value and its chart, then plain rows with a chevron and the amount on
 * the right, and a side panel with this month's standing and the invite link.
 */

export type Following = Awaited<ReturnType<typeof readFollowing>>;
export type MonthStanding = {
  profitCents: number;
  orders: number;
  markets: number;
  rank: number | null;
  minOrders: number;
  minMarkets: number;
  prizeOn: boolean;
  prizeDollars: number;
  activeTraders: number;
  unlockTraders: number;
};
export type Invite = {
  link: string;
  invited: number;
  paidThisMonth: number;
  referrerDollars: number;
  refereeDollars: number;
  perMonth: number;
};

const count = new Intl.NumberFormat("en-US");
const signed = (cents: number) => (cents > 0 ? "+" : cents < 0 ? "−" : "") + usd(Math.abs(cents));
const sideName = (o: Outcome) => (o === "yes" ? "Yes" : "No");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function Row({
  title,
  note,
  value,
  children,
  open = false,
}: {
  title: string;
  note?: string;
  value: string;
  children?: ReactNode;
  open?: boolean;
}) {
  const head = (
    <>
      <span className="row-title">
        <strong>
          {title}
          {children ? <ChevronDown size={16} aria-hidden="true" className="row-chevron" /> : null}
        </strong>
        {note && <span className="muted">{note}</span>}
      </span>
      <span className="row-value">{value}</span>
    </>
  );
  if (!children) return <div className="overview-row">{head}</div>;
  return (
    <details className="overview-row" open={open}>
      <summary>{head}</summary>
      <div className="row-body">{children}</div>
    </details>
  );
}

function Side({ outcome }: { outcome: Outcome }) {
  return <span className={outcome === "yes" ? "is-yes" : "is-no"}>{sideName(outcome)}</span>;
}

export function PortfolioView({
  portfolio,
  orders,
  fills,
  marketNames,
  month,
  invite,
  following,
  saved,
}: {
  portfolio: Portfolio;
  orders: { id: string; marketId: string; outcome: Outcome; direction: Direction; price: number; remaining: number }[];
  fills: { id: string; marketId: string; outcome: Outcome; price: number; quantity: number; at: number; bought: boolean }[];
  marketNames: Record<string, string>;
  month: MonthStanding;
  invite: Invite;
  following: Following;
  saved: VideoCardData[];
}) {
  const name = (id: string) => marketNames[id] ?? "Market";
  const positionsValue = portfolio.positions.reduce((n, p) => n + p.valueCents, 0);
  const toGo = [
    month.orders < month.minOrders ? plural(month.minOrders - month.orders, "more order", "more orders") : null,
    month.markets < month.minMarkets ? plural(month.minMarkets - month.markets, "more market", "more markets") : null,
  ].filter(Boolean);
  return (
    <div className="overview">
      <div className="overview-main">
        <ValueChart history={portfolio.history} />

        <div className="overview-rows">
          <Row title="Cash" note="Play money to trade with" value={usd(portfolio.cash)} />
          {portfolio.reserved > 0 && (
            <Row title="Reserved for orders" note="Held for your open buy orders" value={usd(portfolio.reserved)} />
          )}
          <Row
            title="Positions"
            note={
              portfolio.positions.length
                ? `${plural(portfolio.positions.length, "position", "positions")} at today’s prices`
                : "No positions yet"
            }
            value={usd(positionsValue)}
            open={portfolio.positions.length > 0}
          >
            {portfolio.positions.length ? (
              <ul className="row-list">
                {portfolio.positions.map((p) => (
                  <li key={`${p.marketId}:${p.outcome}`}>
                    <Link href={`/markets/${p.marketId}`}>{name(p.marketId)}</Link>
                    <span className="muted">
                      <Side outcome={p.outcome} /> · {count.format(p.contracts)} at {p.priceCents}¢
                    </span>
                    <span className="row-value">{usd(p.valueCents)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                <Link href="/markets">Explore markets</Link> to take your first position.
              </p>
            )}
          </Row>
          {orders.length > 0 && (
            <Row title="Open orders" note="Resting in the order book" value={String(orders.length)}>
              <ul className="row-list">
                {orders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/markets/${o.marketId}`}>{name(o.marketId)}</Link>
                    <span className="muted">
                      {o.direction === "buy" ? "Buy" : "Sell"} <Side outcome={o.outcome} /> · {count.format(o.remaining)} at {o.price}¢
                    </span>
                    <CancelOrder id={o.id} />
                  </li>
                ))}
              </ul>
            </Row>
          )}
          {fills.length > 0 && (
            <Row title="Recent trades" note="Your latest fills" value={String(fills.length)}>
              <ul className="row-list">
                {fills.map((f) => (
                  <li key={f.id}>
                    <Link href={`/markets/${f.marketId}`}>{name(f.marketId)}</Link>
                    <span className="muted">
                      {f.bought ? "Bought" : "Sold"} {count.format(f.quantity)} <Side outcome={f.outcome} /> at {f.price}¢ ·{" "}
                      {new Date(f.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    </span>
                  </li>
                ))}
              </ul>
            </Row>
          )}
          <p className="muted overview-note">Play money has no cash value and can’t be bought, sold or withdrawn.</p>
        </div>

        {saved.length > 0 && (
          <section className="overview-section">
            <h2>Saved videos</h2>
            <ul className="saved-grid">
              {saved.map((video) => (
                <li key={video.id}>
                  <Link href={`/watch/${video.id}`}>
                    <StartupThumb
                      startup={video.startup}
                      founder={video.founder}
                      imageUrl={video.thumbnailUrl}
                      durationSeconds={video.durationSeconds}
                    />
                    <span className="saved-title">{video.title}</span>
                    <span className="muted">{video.startup.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="overview-section">
          <h2>Following</h2>
          {following.founders.length + following.startups.length === 0 ? (
            <p className="muted">Follow founders and startups to see their next update here.</p>
          ) : (
            <ul className="following-list">
              {following.founders.map((f) => (
                <li key={f.id}>
                  <Link href={`/founders/${f.handle}`}>{f.name}</Link>
                </li>
              ))}
              {following.startups.map((s) => (
                <li key={s.id}>
                  <Link href={`/startups/${s.slug}`}>{s.name}</Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="overview-side" aria-label="This month and invites">
        <section className="side-card" aria-labelledby="month-title">
          <h2 id="month-title">This month</h2>
          <div className="side-card-body">
            <p className={`side-profit ${month.profitCents >= 0 ? "is-up" : "is-down"}`}>{signed(month.profitCents)}</p>
            <p className="muted">
              {month.rank
                ? `#${month.rank} on the leaderboard`
                : toGo.length
                  ? `${toGo.join(" and ")} to get on the leaderboard`
                  : "Not on the leaderboard yet"}
            </p>
            <p className="side-prize">
              {month.prizeOn
                ? `The $${month.prizeDollars} prize is on this month.`
                : `The $${month.prizeDollars} prize unlocks at ${count.format(month.unlockTraders)} active traders: ${count.format(month.activeTraders)} so far.`}
            </p>
          </div>
          <Link className="side-link" href="/leaderboard">
            Leaderboard <ChevronRight size={18} aria-hidden="true" />
          </Link>
        </section>
        <ReferralCard {...invite} />
      </aside>
    </div>
  );
}
