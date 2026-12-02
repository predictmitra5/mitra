import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import { PLAY } from "./config";
import { monthOf, monthStart } from "./month";

/*
 * The portfolio's value and its history (DECISIONS.md 2026-12-01, "The
 * portfolio looks like Robinhood's portfolio overview"). Value is cash, reserved
 * cash and contracts at the Mitra market maker's price at that moment. History
 * is rebuilt from the account's own append-only rows, so it needs nothing stored.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Database<Q extends PgQueryResultHKT = any> = PgDatabase<Q, typeof schema>;
const { playAccounts, playLedger, playContractChanges, playPricePoints } = schema;

const DAY = 86_400_000;
export const VALUE_RANGES = ["1W", "1M", "3M", "YTD", "1Y", "ALL"] as const;
export type ValueRange = (typeof VALUE_RANGES)[number];
export type ValuePoint = { at: number; cents: number };
const SAMPLES = 90;

type Row = { at: number; cents: number };
type Change = { at: number; marketId: string; outcome: string; delta: number };

/** Cash, holdings and prices in force at `t`, from rows sorted by time. */
export function valueAt(t: number, ledger: readonly Row[], changes: readonly Change[], prices: ReadonlyMap<string, Row[]>) {
  let cents = 0;
  for (const r of ledger) {
    if (r.at > t) break;
    cents += r.cents;
  }
  const held = new Map<string, number>();
  for (const c of changes) {
    if (c.at > t) break;
    const key = `${c.marketId}:${c.outcome}`;
    held.set(key, (held.get(key) ?? 0) + c.delta);
  }
  for (const [key, quantity] of held) {
    if (!quantity) continue;
    const [marketId, outcome] = key.split(":");
    let yes = 50;
    for (const p of prices.get(marketId) ?? []) {
      if (p.at > t) break;
      yes = p.cents;
    }
    cents += quantity * (outcome === "yes" ? yes : 100 - yes);
  }
  return cents;
}

/** When each range starts, never before the account opened. */
export function rangeStart(range: ValueRange, now: number, opened: number) {
  const span: Record<ValueRange, number> = {
    "1W": 7 * DAY,
    "1M": 30 * DAY,
    "3M": 92 * DAY,
    YTD: now - monthStart(`${monthOf(new Date(now)).slice(0, 4)}-01`).getTime(),
    "1Y": 365 * DAY,
    ALL: now - opened,
  };
  return Math.min(now, Math.max(opened, now - span[range]));
}

/** Evenly spaced moments across a range, ending now. */
export function samples(start: number, end: number, count = SAMPLES) {
  if (end <= start) return [start, end];
  return Array.from({ length: count }, (_, i) => Math.round(start + ((end - start) * i) / (count - 1)));
}

export type Portfolio = {
  opened: boolean;
  valueCents: number;
  cash: number;
  reserved: number;
  positions: { marketId: string; outcome: "yes" | "no"; contracts: number; priceCents: number; valueCents: number }[];
  history: Record<ValueRange, ValuePoint[]>;
};

/** The account's value now, its positions at today's prices, and its value over each range. */
export async function readPortfolio(db: Database, userId: string, now: Date = new Date()): Promise<Portfolio> {
  const end = now.getTime();
  const [account] = await db.select().from(playAccounts).where(eq(playAccounts.userId, userId));
  if (!account) {
    // Not opened yet: the $10,000 it will open with, flat.
    const flat = { at: end, cents: PLAY.startingCents };
    return {
      opened: false,
      valueCents: PLAY.startingCents,
      cash: PLAY.startingCents,
      reserved: 0,
      positions: [],
      history: Object.fromEntries(VALUE_RANGES.map((r) => [r, [{ ...flat, at: end - 7 * DAY }, flat]])) as Portfolio["history"],
    };
  }
  const [ledgerRows, changeRows] = await Promise.all([
    db.select().from(playLedger).where(eq(playLedger.userId, userId)).orderBy(asc(playLedger.at)),
    db.select().from(playContractChanges).where(eq(playContractChanges.userId, userId)).orderBy(asc(playContractChanges.at)),
  ]);
  const markets = [...new Set(changeRows.map((c) => c.marketId))];
  const priceRows = markets.length
    ? await db
        .select()
        .from(playPricePoints)
        .where(and(inArray(playPricePoints.marketId, markets)))
        .orderBy(asc(playPricePoints.at))
    : [];
  const ledger = ledgerRows.map((r) => ({ at: r.at.getTime(), cents: r.availableDelta + r.reservedDelta }));
  const changes = changeRows.map((c) => ({ at: c.at.getTime(), marketId: c.marketId, outcome: c.outcome, delta: c.delta }));
  const prices = new Map<string, Row[]>();
  for (const p of priceRows) {
    const list = prices.get(p.marketId) ?? [];
    list.push({ at: p.at.getTime(), cents: p.yesCents });
    prices.set(p.marketId, list);
  }

  const held = new Map<string, number>();
  for (const c of changes) held.set(`${c.marketId}:${c.outcome}`, (held.get(`${c.marketId}:${c.outcome}`) ?? 0) + c.delta);
  const latest = (marketId: string) => prices.get(marketId)?.at(-1)?.cents ?? 50;
  const positions = [...held]
    .filter(([, n]) => n > 0)
    .map(([key, contracts]) => {
      const [marketId, outcome] = key.split(":") as [string, "yes" | "no"];
      const yes = latest(marketId);
      const priceCents = outcome === "yes" ? yes : 100 - yes;
      return { marketId, outcome, contracts, priceCents, valueCents: contracts * priceCents };
    })
    .sort((a, b) => b.valueCents - a.valueCents);
  const valueCents = account.available + account.reserved + positions.reduce((n, p) => n + p.valueCents, 0);

  const opened = account.createdAt.getTime();
  const history = Object.fromEntries(
    VALUE_RANGES.map((range) => {
      const points = samples(rangeStart(range, end, opened), end).map((at) => ({ at, cents: valueAt(at, ledger, changes, prices) }));
      // The last point is exactly the headline value.
      points[points.length - 1] = { at: end, cents: valueCents };
      return [range, points];
    }),
  ) as Portfolio["history"];
  return { opened: true, valueCents, cash: account.available, reserved: account.reserved, positions, history };
}
