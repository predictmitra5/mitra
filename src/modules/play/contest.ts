import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, lt, min, ne, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import { isInactive } from "@/modules/account/standing";
import { HOUSE_ID, PLAY } from "./config";
import { monthEnd, monthOf, monthStart, nextMonth, previousMonth } from "./month";

/*
 * The monthly prize (DECISIONS.md 2026-12-01). Profit this month = value at the
 * end minus value at the start, minus bonuses received in the month. Value is
 * cash plus contracts priced at the market maker's price, time-averaged over
 * the month's last 24 hours (live standings use its latest price). Holdings and
 * cash at any past instant are rebuilt from the append-only rows, so a month
 * can be closed exactly, whenever the close runs.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Database<Q extends PgQueryResultHKT = any> = PgDatabase<Q, typeof schema>;
const { playAccounts, playLedger, playContractChanges, playPricePoints, playFills, playMonths, playMonthValues, profiles } = schema;
const GRANTS = ["signup_grant", "referral_bonus", "referral_welcome"];
const c = PLAY.contest;

type Point = { at: number; cents: number };

/** Average price over [start, end), holding each price until the next change. */
export function timeWeighted(points: readonly Point[], start: number, end: number, fallback = 50) {
  const sorted = [...points].sort((a, b) => a.at - b.at);
  let current = [...sorted].reverse().find((p) => p.at <= start)?.cents ?? sorted.find((p) => p.at > start && p.at < end)?.cents ?? fallback;
  let t = start,
    sum = 0;
  for (const p of sorted) {
    if (p.at <= start || p.at >= end) continue;
    sum += current * (p.at - t);
    t = p.at;
    current = p.cents;
  }
  sum += current * (end - t);
  return sum / (end - start);
}

type Holding = { userId: string; marketId: string; outcome: string; quantity: number };

function value(cash: Map<string, number>, holdings: Holding[], price: (marketId: string) => number) {
  const out = new Map(cash);
  for (const h of holdings) {
    const yes = price(h.marketId);
    out.set(h.userId, (out.get(h.userId) ?? 0) + Math.round(h.quantity * (h.outcome === "yes" ? yes : 100 - yes)));
  }
  return out;
}

/** Every member's account value at an instant (cents), positions at the last day's average price. */
export async function valuesAt(db: Database, at: Date) {
  const [cashRows, held] = await Promise.all([
    db
      .select({ userId: playLedger.userId, cents: sql<string>`sum(${playLedger.availableDelta} + ${playLedger.reservedDelta})` })
      .from(playLedger)
      .where(and(lt(playLedger.at, at), ne(playLedger.userId, HOUSE_ID)))
      .groupBy(playLedger.userId),
    db
      .select({
        userId: playContractChanges.userId,
        marketId: playContractChanges.marketId,
        outcome: playContractChanges.outcome,
        quantity: sql<string>`sum(${playContractChanges.delta})`,
      })
      .from(playContractChanges)
      .where(and(lt(playContractChanges.at, at), ne(playContractChanges.userId, HOUSE_ID)))
      .groupBy(playContractChanges.userId, playContractChanges.marketId, playContractChanges.outcome),
  ]);
  const holdings = held.map((h) => ({ ...h, quantity: Number(h.quantity) })).filter((h) => h.quantity !== 0);
  const ids = [...new Set(holdings.map((h) => h.marketId))];
  const points = ids.length
    ? await db
        .select()
        .from(playPricePoints)
        .where(and(inArray(playPricePoints.marketId, ids), lt(playPricePoints.at, at)))
        .orderBy(asc(playPricePoints.at))
    : [];
  const prices = new Map<string, number>();
  for (const id of ids)
    prices.set(
      id,
      timeWeighted(
        points.filter((p) => p.marketId === id).map((p) => ({ at: p.at.getTime(), cents: p.yesCents })),
        at.getTime() - c.valuationWindowMs,
        at.getTime(),
      ),
    );
  return value(new Map(cashRows.map((r) => [r.userId, Number(r.cents)])), holdings, (id) => prices.get(id) ?? 50);
}

/** Every member's value now, at each market's latest price. */
async function valuesNow(db: Database) {
  const [accounts, held] = await Promise.all([
    db.select().from(playAccounts).where(ne(playAccounts.userId, HOUSE_ID)),
    db.select().from(schema.playHoldings).where(ne(schema.playHoldings.userId, HOUSE_ID)),
  ]);
  const holdings = held
    .map((h) => ({ userId: h.userId, marketId: h.marketId, outcome: h.outcome, quantity: h.available + h.reserved }))
    .filter((h) => h.quantity > 0);
  const ids = [...new Set(holdings.map((h) => h.marketId))];
  const latest = ids.length
    ? await db
        .selectDistinctOn([playPricePoints.marketId])
        .from(playPricePoints)
        .where(inArray(playPricePoints.marketId, ids))
        .orderBy(playPricePoints.marketId, desc(playPricePoints.at))
    : [];
  const prices = new Map(latest.map((p) => [p.marketId, p.yesCents]));
  return value(new Map(accounts.map((a) => [a.userId, a.available + a.reserved])), holdings, (id) => prices.get(id) ?? 50);
}

/** Filled orders and markets per member in a month, and the month's volume. */
export async function monthActivity(db: Database, month: string) {
  const start = monthStart(month),
    end = monthEnd(month);
  const [rows, [volume]] = await Promise.all([
    db
      .select({
        userId: playContractChanges.userId,
        orders: sql<string>`count(distinct ${playContractChanges.orderId})`,
        markets: sql<string>`count(distinct ${playContractChanges.marketId})`,
      })
      .from(playContractChanges)
      .where(
        and(
          isNotNull(playContractChanges.orderId),
          ne(playContractChanges.userId, HOUSE_ID),
          gte(playContractChanges.at, start),
          lt(playContractChanges.at, end),
        ),
      )
      .groupBy(playContractChanges.userId),
    db
      .select({ cents: sql<string>`coalesce(sum(${playFills.price} * ${playFills.quantity}), 0)` })
      .from(playFills)
      .where(and(gte(playFills.at, start), lt(playFills.at, end))),
  ]);
  const perUser = new Map(rows.map((r) => [r.userId, { orders: Number(r.orders), markets: Number(r.markets) }]));
  return {
    perUser,
    activeTraders: [...perUser.values()].filter((u) => u.orders >= c.activeOrders).length,
    volumeCents: Number(volume.cents),
  };
}

export const unlocked = (s: { activeTraders: number; volumeCents: number }) =>
  s.activeTraders >= c.unlockTraders && s.volumeCents >= c.unlockVolumeCents;

/** Whether this month has the $500 prize: the month before met both thresholds. */
export async function prizeOn(db: Database, month: string) {
  const prev = previousMonth(month);
  const [closed] = await db.select().from(playMonths).where(eq(playMonths.month, prev));
  if (closed) return unlocked(closed);
  if (monthEnd(prev).getTime() > Date.now()) return false;
  return unlocked(await monthActivity(db, prev));
}

export type Standing = {
  userId: string;
  handle: string;
  displayName: string;
  profitCents: number;
  orders: number;
  markets: number;
  qualified: boolean;
};

async function grantsIn(db: Database, month: string) {
  const rows = await db
    .select({ userId: playLedger.userId, cents: sql<string>`sum(${playLedger.availableDelta})` })
    .from(playLedger)
    .where(and(inArray(playLedger.kind, GRANTS), gte(playLedger.at, monthStart(month)), lt(playLedger.at, monthEnd(month))))
    .groupBy(playLedger.userId);
  return new Map(rows.map((r) => [r.userId, Number(r.cents)]));
}

async function startValues(db: Database, month: string) {
  const stored = await db.select().from(playMonthValues).where(eq(playMonthValues.month, previousMonth(month)));
  if (stored.length) return new Map(stored.map((v) => [v.userId, v.valueCents]));
  return valuesAt(db, monthStart(month));
}

/** Ranks members: profit, then more markets, then the older account. */
async function rank(db: Database, month: string, end: Map<string, number>): Promise<Standing[]> {
  const [start, grants, activity] = await Promise.all([startValues(db, month), grantsIn(db, month), monthActivity(db, month)]);
  const ids = [...end.keys()];
  if (!ids.length) return [];
  const people = await db.select().from(profiles).where(inArray(profiles.id, ids));
  const out: (Standing & { since: number })[] = [];
  for (const p of people) {
    const a = activity.perUser.get(p.id) ?? { orders: 0, markets: 0 };
    out.push({
      userId: p.id,
      handle: p.handle,
      displayName: p.displayName,
      profitCents: (end.get(p.id) ?? 0) - (start.get(p.id) ?? 0) - (grants.get(p.id) ?? 0),
      orders: a.orders,
      markets: a.markets,
      qualified:
        a.orders >= c.minOrders && a.markets >= c.minMarkets && !!p.adultConfirmedAt && !isInactive(p) && p.isOwner !== 1,
      since: p.createdAt.getTime(),
    });
  }
  out.sort((x, y) => y.profitCents - x.profitCents || y.markets - x.markets || x.since - y.since);
  return out.map(({ since, ...s }) => (void since, s));
}

/** This month's standings, live. */
export async function liveStandings(db: Database, now: Date = new Date()) {
  const month = monthOf(now);
  const [standings, activity, on] = await Promise.all([rank(db, month, await valuesNow(db)), monthActivity(db, month), prizeOn(db, month)]);
  return { month, standings, activeTraders: activity.activeTraders, volumeCents: activity.volumeCents, prizeOn: on };
}

/** Closes a finished month once: end values, the ranking, and the winner when the prize was on. */
export async function closeMonth(db: Database, month: string, now: Date = new Date()) {
  const end = monthEnd(month);
  if (now.getTime() < end.getTime()) throw new Error("The month has not ended.");
  const [done] = await db.select().from(playMonths).where(eq(playMonths.month, month));
  if (done) return done;
  const [values, activity, on] = await Promise.all([valuesAt(db, end), monthActivity(db, month), prizeOn(db, month)]);
  const standings = await rank(db, month, values);
  const winner = on ? standings.find((s) => s.qualified && s.profitCents > 0) : undefined;
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(playMonths)
      .values({
        month,
        activeTraders: activity.activeTraders,
        volumeCents: activity.volumeCents,
        prizeOn: on,
        winnerUserId: winner?.userId ?? null,
        results: standings.filter((s) => s.qualified).slice(0, 50).map((s) => ({ userId: s.userId, profitCents: s.profitCents, orders: s.orders, markets: s.markets })),
        closedAt: now,
      })
      .onConflictDoNothing()
      .returning();
    if (row && values.size)
      await tx
        .insert(playMonthValues)
        .values([...values].map(([userId, valueCents]) => ({ userId, month, valueCents })))
        .onConflictDoNothing();
    return row;
  });
}

/** Closes every finished month since play money began. Run by the daily maintenance. */
export async function closeDueMonths(db: Database, now: Date = new Date()) {
  const [first] = await db.select({ at: min(playAccounts.createdAt) }).from(playAccounts).where(ne(playAccounts.userId, HOUSE_ID));
  if (!first?.at) return [];
  const closed: string[] = [];
  for (let m = monthOf(first.at); monthEnd(m).getTime() <= now.getTime(); m = nextMonth(m)) {
    await closeMonth(db, m, now);
    closed.push(m);
  }
  return closed;
}

/** Closed months, newest first, with the winner's name. */
export async function pastMonths(db: Database, limit = 12) {
  const rows = await db.select().from(playMonths).orderBy(desc(playMonths.month)).limit(limit);
  const ids = rows.map((r) => r.winnerUserId).filter((id): id is string => !!id);
  const people = ids.length ? await db.select().from(profiles).where(inArray(profiles.id, ids)) : [];
  return rows.map((r) => ({ ...r, winner: people.find((p) => p.id === r.winnerUserId) ?? null }));
}
