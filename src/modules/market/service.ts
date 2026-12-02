import { and, eq, inArray, isNotNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import { isUuid } from "./input";
import { tradeBlockReason } from "./eligibility";
import { isInactive } from "@/modules/account/standing";
import { quotes } from "@/modules/exchange/engine";
import { atRisk, readPlayFunds, readPlayHoldings, readPlayMarkets } from "@/modules/play/store";
import { HOUSE_ID, PLAY } from "@/modules/play/config";
import { demoBook, demoQuote } from "@/modules/startups/demo/simulated";
const {
  markets,
  profiles,
  marketOutcomeDeciders,
  venues,
  events,
  resolutionSources,
  startups,
  startupFounders,
  founders,
} = schema;
type Database<Q extends PgQueryResultHKT> = PgDatabase<Q, typeof schema>;
type Market = typeof markets.$inferSelect;
const publicStatuses = [
  "open",
  "closed",
  "ruled",
  "settled",
  "cancelled",
] as const;
export async function readPublicMarket<Q extends PgQueryResultHKT>(
  database: Database<Q>,
  id: string,
) {
  if (!isUuid(id)) return null;
  const [row] = await database
    .select({
      id: markets.id,
      question: markets.question,
      shortQuestion: markets.shortQuestion,
      resolutionCriteria: markets.resolutionCriteria,
      status: markets.status,
      deadlineAt: markets.deadlineAt,
      evidenceDeadlineAt: markets.evidenceDeadlineAt,
      tradingClosedAt: markets.tradingClosedAt,
      ruledOutcome: markets.ruledOutcome,
      rulingReason: markets.rulingReason,
      rulingVersion: markets.rulingVersion,
      ruledAt: markets.ruledAt,
      contestEndsAt: markets.contestEndsAt,
      settledAt: markets.settledAt,
      cancelledAt: markets.cancelledAt,
      approvedAt: markets.approvedAt,
      openingProbabilityBp: markets.openingProbabilityBp,
      campus: markets.campus,
      category: markets.category,
      isSample: markets.isSample,
      windowStartAt: markets.windowStartAt,
      windowEndAt: markets.windowEndAt,
      timeZone: markets.timeZone,
      yesCondition: markets.yesCondition,
      noCondition: markets.noCondition,
      venueName: venues.name,
      venueSlug: venues.slug,
      venueArea: venues.area,
      eventTitle: events.title,
      sourceName: resolutionSources.name,
      sourceMethod: resolutionSources.method,
      sourceUrl: resolutionSources.url,
      sourceOperational: resolutionSources.operational,
      startupId: markets.startupId,
      milestoneKind: markets.milestoneKind,
      pausedAt: markets.pausedAt,
      pausedReason: markets.pausedReason,
      createdAt: markets.createdAt,
      liquidityMicro: markets.liquidityMicro,
      yesSharesMicro: markets.yesSharesMicro,
      noSharesMicro: markets.noSharesMicro,
    })
    .from(markets)
    .leftJoin(venues, eq(venues.id, markets.venueId))
    .leftJoin(events, eq(events.id, markets.eventId))
    .leftJoin(
      resolutionSources,
      eq(resolutionSources.id, markets.resolutionSourceId),
    )
    .where(
      and(
        eq(markets.id, id),
        eq(markets.listed, true),
        isNotNull(markets.approvedAt),
        inArray(markets.status, [...publicStatuses]),
      ),
    )
    .limit(1);
  if (!row || !row.startupId) return null;
  const {
    liquidityMicro: _l,
    yesSharesMicro: _y,
    noSharesMicro: _n,
    ...fields
  } = row;
  void _l;
  void _y;
  void _n;
  const tradingOpen =
    row.status === "open" &&
    !row.tradingClosedAt &&
    !row.pausedAt &&
    row.deadlineAt.getTime() > Date.now();
  if (row.isSample) {
    // Demo markets show simulated trading (DECISIONS.md 2026-11-15). Nothing is
    // read from or written to the exchange; no order can be placed on them.
    const now = new Date();
    const demo = {
      id: row.id,
      openedAt: row.approvedAt ?? row.createdAt,
      deadlineAt: row.deadlineAt,
      tradingOpen,
      ruledOutcome: row.ruledOutcome,
    };
    const d = demoQuote(demo, now);
    return {
      ...fields,
      liquidity: 0,
      tradingOpen,
      contestOpen:
        row.status === "ruled" &&
        !!row.contestEndsAt &&
        row.contestEndsAt.getTime() > Date.now(),
      yesPrice: d.lastYesCents / 100,
      hasPrice: true,
      yesAskCents: d.yesAskCents,
      noAskCents: d.noAskCents,
      book: demoBook(demo, now) as { outcome: "yes" | "no"; direction: "buy" | "sell"; price: number; quantity: number }[],
    };
  }
  // Real markets trade play money (DECISIONS.md 2026-12-01).
  const state = await readPlayMarkets(database, [id]),
    q = quotes(state, id, Date.now(), [HOUSE_ID]);
  return {
    ...fields,
    liquidity: 0,
    tradingOpen,
    contestOpen:
      row.status === "ruled" &&
      !!row.contestEndsAt &&
      row.contestEndsAt.getTime() > Date.now(),
    yesPrice: q.lastYes === null ? 0.5 : q.lastYes / 100,
    hasPrice: q.lastYes !== null,
    yesAskCents: q.yes?.price ?? null,
    noAskCents: q.no?.price ?? null,
    book: state.orders
      .filter((o) => o.marketId === id && o.status === "open")
      .map((o) => ({
        outcome: o.outcome,
        direction: o.direction,
        price: o.price,
        quantity: o.remaining,
      })),
  };
}

export async function insidersFor<Q extends PgQueryResultHKT>(
  database: Database<Q>,
  market: Pick<Market, "startupId">,
): Promise<string[]> {
  if (!market.startupId) return [];
  // Two independent reads, side by side (2026-10-22). Only the market page's
  // read-only trader lookup calls this; it is never inside a transaction.
  const [linked, [startup]] = await Promise.all([
    database
      .select({ userId: founders.userId })
      .from(startupFounders)
      .innerJoin(founders, eq(founders.id, startupFounders.founderId))
      .where(eq(startupFounders.startupId, market.startupId)),
    database
      .select({ createdBy: startups.createdBy })
      .from(startups)
      .where(eq(startups.id, market.startupId)),
  ]);
  return [
    ...new Set(
      [...linked.map((row) => row.userId), startup?.createdBy ?? null].filter(
        (id): id is string => !!id,
      ),
    ),
  ];
}

export async function readTrader<Q extends PgQueryResultHKT>(
  database: Database<Q>,
  userId: string,
  marketId: string,
) {
  // Read-only, so the independent reads run side by side (2026-10-22); the
  // insiders need the market's startup, so they follow. Nothing is returned
  // unless the profile and market checks pass, exactly as before.
  const [[profile], [market], deciders, held, cash, risk] = await Promise.all([
    database.select().from(profiles).where(eq(profiles.id, userId)),
    database.select().from(markets).where(eq(markets.id, marketId)),
    database.select().from(marketOutcomeDeciders).where(eq(marketOutcomeDeciders.marketId, marketId)),
    readPlayHoldings(database, userId, marketId),
    readPlayFunds(database, userId),
    isUuid(marketId) ? atRisk(database, userId, marketId) : Promise.resolve(0),
  ]);
  if (!profile || isInactive(profile) || !profile.adultConfirmedAt) return null;
  if (!market?.startupId) return null;
  const block = tradeBlockReason(userId, {
    subjectUserId: null,
    outcomeDeciderUserIds: [
      ...deciders.map((d) => d.userId),
      ...(profile.isOwner === 1 ? [userId] : []),
    ],
    insiderUserIds: await insidersFor(database, market),
  });
  const amount = (side: "yes" | "no") =>
      held
        .filter((p) => p.outcome === side)
        .reduce((n, p) => n + p.available + p.reserved, 0) * 1_000_000;
  return {
    balanceMicro: cash.available * 10_000,
    allowanceMicro: Math.max(0, PLAY.perMarketLimitCents - risk) * 10_000,
    position: {
      yesSharesMicro: amount("yes"),
      noSharesMicro: amount("no"),
      yesCostBasisMicro: 0,
      noCostBasisMicro: 0,
    },
    blocked: block
      ? "You cannot trade this market because you help decide or influence its outcome."
      : null,
  };
}
