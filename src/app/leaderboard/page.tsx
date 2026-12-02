import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db/client";
import { currentIdentity } from "@/modules/auth/server";
import { readViewerOrNull } from "@/modules/account/viewer";
import { usd, usdShort } from "@/modules/exchange/format";
import { PLAY } from "@/modules/play/config";
import { liveStandings, pastMonths } from "@/modules/play/contest";
import { monthName } from "@/modules/play/month";
import { MarketFooter, MarketHeader } from "@/app/components/market/market-header";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Leaderboard",
  description: "This month's top Mitra traders by play-money profit, and the monthly prize.",
};

const count = new Intl.NumberFormat("en-US");
const signed = (cents: number) => (cents > 0 ? "+" : cents < 0 ? "−" : "") + usd(Math.abs(cents));

/** The monthly prize and its standings (DECISIONS.md 2026-12-01). */
export default async function Leaderboard() {
  const db = getDb();
  const identity = await currentIdentity().catch(() => null);
  const [viewer, live, past] = await Promise.all([
    identity ? readViewerOrNull(db, identity.id) : Promise.resolve(null),
    liveStandings(db),
    pastMonths(db, 6),
  ]);
  const c = PLAY.contest;
  const qualified = live.standings.filter((s) => s.qualified);
  const me = identity ? live.standings.find((s) => s.userId === identity.id) : undefined;
  const myRank = me?.qualified ? qualified.indexOf(me) + 1 : null;
  const traders = Math.min(1, live.activeTraders / c.unlockTraders),
    volume = Math.min(1, live.volumeCents / c.unlockVolumeCents);
  return (
    <div className="market-shell">
      <MarketHeader viewer={viewer} active="leaderboard" />
      <main className="account leaderboard">
        <header className="leaderboard-hero">
          <span className="eyebrow">{monthName(live.month).toUpperCase()}</span>
          <h1>{live.prizeOn ? `$${c.prizeDollars} to this month’s top trader` : "Monthly leaderboard"}</h1>
          <p className="muted">
            Ranked by play-money profit this month. Bonuses don’t count. To place, make {c.minOrders}+ filled orders across {c.minMarkets}+ markets.{" "}
            <Link href="/prize-rules">Rules</Link>
          </p>
        </header>

        {!live.prizeOn && (
          <section className="unlock" aria-labelledby="unlock-title">
            <h2 id="unlock-title">Unlock the ${c.prizeDollars} monthly prize</h2>
            <p className="muted account-small">
              The prize switches on for the next month once a month reaches {count.format(c.unlockTraders)} active traders ({c.activeOrders}+ filled orders) and{" "}
              {usdShort(c.unlockVolumeCents)} in play volume. Invite friends from your <Link href="/account">account</Link>.
            </p>
            <div className="unlock-bars">
              <div>
                <span>
                  Active traders <strong>{count.format(live.activeTraders)} / {count.format(c.unlockTraders)}</strong>
                </span>
                <span className="unlock-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(traders * 100)}>
                  <span style={{ width: `${traders * 100}%` }} />
                </span>
              </div>
              <div>
                <span>
                  Play volume <strong>{usdShort(live.volumeCents)} / {usdShort(c.unlockVolumeCents)}</strong>
                </span>
                <span className="unlock-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(volume * 100)}>
                  <span style={{ width: `${volume * 100}%` }} />
                </span>
              </div>
            </div>
          </section>
        )}

        {me && (
          <p className="leaderboard-me">
            You: <strong>{signed(me.profitCents)}</strong> this month · {me.orders} orders · {me.markets} markets ·{" "}
            {myRank ? `#${myRank}` : `${Math.max(0, c.minOrders - me.orders)} orders and ${Math.max(0, c.minMarkets - me.markets)} markets to go`}
          </p>
        )}

        <section aria-labelledby="standings-title">
          <h2 id="standings-title">Standings</h2>
          {qualified.length ? (
            <ol className="standings">
              {qualified.slice(0, 50).map((s, i) => (
                <li key={s.userId} className={s.userId === identity?.id ? "is-me" : undefined}>
                  <span className="standings-rank">{i + 1}</span>
                  <span className="standings-name">
                    {s.displayName} <span className="muted">@{s.handle}</span>
                  </span>
                  <span className={`standings-profit${s.profitCents >= 0 ? " is-up" : " is-down"}`}>{signed(s.profitCents)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted">Nobody has placed yet this month. Make {c.minOrders} trades across {c.minMarkets} markets to get on the board.</p>
          )}
        </section>

        {past.length > 0 && (
          <section aria-labelledby="past-title">
            <h2 id="past-title">Past months</h2>
            <ul className="past-months">
              {past.map((m) => (
                <li key={m.month}>
                  <span>{monthName(m.month)}</span>
                  <span className="muted">
                    {m.prizeOn ? (m.winner ? `Winner: @${m.winner.handle}` : "Prize on; no qualifying profit") : "Prize not unlocked"} ·{" "}
                    {count.format(m.activeTraders)} traders
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <MarketFooter />
    </div>
  );
}
