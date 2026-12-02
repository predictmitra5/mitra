import type { Metadata } from "next";
import { eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db/client";
import { currentIdentity } from "@/modules/auth/server";
import { appOrigin } from "@/modules/auth/config";
import { readViewerOrNull } from "@/modules/account/viewer";
import { readFollowing, readSavedVideoIds } from "@/modules/social/service";
import { readVideoCards } from "@/modules/startups/read";
import { readPlayPortfolio, readReferrals } from "@/modules/play/store";
import { readPortfolio } from "@/modules/play/portfolio";
import { liveStandings } from "@/modules/play/contest";
import { PLAY } from "@/modules/play/config";
import { readCards } from "@/modules/discovery/feed";
import { MarketHeader, MarketFooter } from "@/app/components/market/market-header";
import { toVideoCardData } from "@/app/components/feed/video-data";
import { PortfolioView, type MonthStanding } from "./portfolio-view";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Portfolio",
  robots: { index: false, follow: false },
};

/** The portfolio overview, Robinhood's way, on play money (DECISIONS.md 2026-12-01). */
export default async function Portfolio() {
  const identity = await currentIdentity();
  if (!identity) redirect("/sign-in");
  const db = getDb();
  const [viewer, play, portfolio, live, referrals, following, savedIds, rows] = await Promise.all([
    readViewerOrNull(db, identity.id),
    readPlayPortfolio(db, identity.id),
    readPortfolio(db, identity.id),
    liveStandings(db).catch(() => null),
    readReferrals(db, identity.id),
    readFollowing(db, identity.id),
    readSavedVideoIds(db, identity.id, 12),
    db.select().from(schema.profiles).where(eq(schema.profiles.id, identity.id)),
  ]);
  const p = rows[0];
  if (!p?.adultConfirmedAt) redirect("/welcome");

  // Which side of each fill was this member's own order.
  const fillOrderIds = [...new Set(play.fills.flatMap((f) => [f.makerId, f.takerId]))];
  const mine = fillOrderIds.length
    ? await db.select().from(schema.playOrders).where(inArray(schema.playOrders.id, fillOrderIds))
    : [];
  const own = new Map(mine.filter((o) => o.userId === identity.id).map((o) => [o.id, o]));
  const fills = play.fills.flatMap((f) => {
    const order = own.get(f.takerId) ?? own.get(f.makerId);
    if (!order) return [];
    const outcome = order.outcome as "yes" | "no";
    return [
      {
        id: f.id,
        marketId: f.marketId,
        outcome,
        price: outcome === f.outcome ? f.price : 100 - f.price,
        quantity: f.quantity,
        at: f.at,
        bought: order.direction === "buy",
      },
    ];
  });

  const [saved, cards] = await Promise.all([
    readVideoCards(db, savedIds, identity.id),
    readCards(db, [...new Set([...play.orders, ...portfolio.positions, ...fills].map((x) => x.marketId))]),
  ]);

  const c = PLAY.contest;
  const qualified = live?.standings.filter((s) => s.qualified) ?? [];
  const me = live?.standings.find((s) => s.userId === identity.id);
  const month: MonthStanding = {
    profitCents: me?.profitCents ?? 0,
    orders: me?.orders ?? 0,
    markets: me?.markets ?? 0,
    rank: me?.qualified ? qualified.indexOf(me) + 1 : null,
    minOrders: c.minOrders,
    minMarkets: c.minMarkets,
    prizeOn: live?.prizeOn ?? false,
    prizeDollars: c.prizeDollars,
    activeTraders: live?.activeTraders ?? 0,
    unlockTraders: c.unlockTraders,
  };

  return (
    <div className="market-shell">
      <MarketHeader viewer={viewer} active="portfolio" />
      <main className="portfolio-overview">
        <PortfolioView
          portfolio={portfolio}
          orders={play.orders.map((o) => ({
            id: o.id,
            marketId: o.marketId,
            outcome: o.outcome,
            direction: o.direction,
            price: o.price,
            remaining: o.remaining,
          }))}
          fills={fills}
          marketNames={Object.fromEntries(cards.map((card) => [card.id, card.shortQuestion ?? card.question]))}
          month={month}
          invite={{
            link: `${appOrigin()}/r/${p.handle}`,
            invited: referrals.invited,
            paidThisMonth: referrals.paidThisMonth,
            referrerDollars: PLAY.referral.referrerCents / 100,
            refereeDollars: PLAY.referral.refereeCents / 100,
            perMonth: PLAY.referral.paidPerMonth,
          }}
          following={following}
          saved={saved.map(toVideoCardData)}
        />
      </main>
      <MarketFooter />
    </div>
  );
}
