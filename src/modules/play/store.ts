import "server-only";
import { randomUUID } from "node:crypto";
import { and, desc, eq, gte, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "@/db/schema";
import {
  cancelOrder,
  emptyState,
  ExchangeError,
  placeOrder,
  settle,
  type Fill,
  type Holding,
  type Order,
  type Outcome,
  type State,
  type Terms,
} from "@/modules/exchange/engine";
import { activeMember, buildTerms } from "@/modules/exchange/store";
import { isInactive } from "@/modules/account/standing";
import { isUuid } from "@/modules/market/input";
import { HOUSE_ID, MAKER, PLAY } from "./config";
import { fairCents, makerQuotes } from "./maker";
import { monthStart, monthOf } from "./month";

/*
 * Play money (DECISIONS.md 2026-12-01). Each market is matched on its own,
 * through the exchange engine's Kalshi rules, on a slice of state rebuilt from
 * these rows: its open orders and holdings, and the balances of everyone with
 * an order there. The market's play_markets row is locked for the whole
 * transaction, so one market matches one order at a time; balances change by
 * increments, and the placing member's account row is locked, so trades in two
 * markets at once cannot overspend.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Database<Q extends PgQueryResultHKT = any> = PgDatabase<Q, typeof schema>;
const {
  playAccounts,
  playLedger,
  playMarkets,
  playOrders,
  playHoldings,
  playFills,
  playContractChanges,
  playPricePoints,
  playReferrals,
  markets,
  profiles,
} = schema;

export class PlayError extends Error {
  constructor(public code: string, message: string) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  INSUFFICIENT_FUNDS: "You don’t have enough play money for this order.",
  INSUFFICIENT_CONTRACTS: "You can only sell contracts you own.",
  MARKET_CLOSED: "Trading is closed or paused on this market.",
  CONFLICT: "You can’t trade a market whose outcome you can influence or know privately.",
  SELF_TRADE: "This order would trade with your own resting order. Cancel that one first.",
  INVALID_ORDER: "Prices are 1–99¢ and contracts are whole numbers.",
  INVALID_AMOUNT: "Prices are 1–99¢ and contracts are whole numbers.",
};

/** Safe text for an engine or play error. */
export function playMessage(error: unknown) {
  if (error instanceof PlayError) return error.message;
  if (error instanceof ExchangeError) return MESSAGES[error.code] ?? "The order couldn’t be placed. Reload and try again.";
  return "The order couldn’t be placed. Reload and try again.";
}

/** Opens a play account with its grant, once. Returns true when it was just opened. */
export async function ensureAccount(tx: Database, userId: string, now: Date) {
  const house = userId === HOUSE_ID,
    start = house ? MAKER.bankrollCents : PLAY.startingCents;
  const [made] = await tx
    .insert(playAccounts)
    .values({ userId, available: start, reserved: 0, createdAt: now })
    .onConflictDoNothing()
    .returning();
  if (made)
    await tx.insert(playLedger).values({
      userId,
      kind: house ? "house_issuance" : "signup_grant",
      availableDelta: start,
      reservedDelta: 0,
      ref: `grant:${userId}`,
      at: now,
    });
  return !!made;
}

/** A real market play money can trade: approved, a startup's, not a demo, listed. */
async function playableMarket(tx: Database, marketId: string) {
  const [m] = await tx.select().from(markets).where(eq(markets.id, marketId));
  if (!m || !m.approvedAt || !m.startupId || m.isSample || !m.listed)
    throw new PlayError("NOT_PLAYABLE", "This market doesn’t take play-money orders.");
  return m;
}

type Slice = { state: State; before: State; seeds: number };

/** The exchange's terms; a source named without a link still counts as the named source. */
async function playTerms(tx: Database, marketId: string): Promise<Terms> {
  const terms = await buildTerms(tx, marketId);
  if (!terms.source) {
    const [row] = await tx
      .select({ name: schema.resolutionSources.name })
      .from(markets)
      .innerJoin(schema.resolutionSources, eq(schema.resolutionSources.id, markets.resolutionSourceId))
      .where(eq(markets.id, marketId));
    terms.source = row?.name ?? "";
  }
  return terms;
}

async function lockMarket(tx: Database, marketId: string) {
  await tx.insert(playMarkets).values({ marketId }).onConflictDoNothing();
  const [row] = await tx.select().from(playMarkets).where(eq(playMarkets.marketId, marketId)).for("update");
  return row;
}

const toOrder = (o: typeof playOrders.$inferSelect): Order => ({
  id: o.id,
  userId: o.userId,
  marketId: o.marketId,
  outcome: o.outcome as Outcome,
  direction: o.direction as Order["direction"],
  price: o.price,
  quantity: o.quantity,
  remaining: o.remaining,
  sequence: o.sequence,
  createdAt: o.createdAt.getTime(),
  status: o.status as Order["status"],
});

/** The market's state as the engine sees it. Reserved funds are seeded per market only. */
async function loadSlice(
  tx: Database,
  market: typeof playMarkets.$inferSelect,
  terms: Terms,
  users: string[],
  now: Date,
): Promise<Slice> {
  const marketId = market.marketId;
  const [orders, holdings] = await Promise.all([
    tx.select().from(playOrders).where(and(eq(playOrders.marketId, marketId), eq(playOrders.status, "open"))),
    tx.select().from(playHoldings).where(eq(playHoldings.marketId, marketId)),
  ]);
  const ids = [...new Set([...users, HOUSE_ID, ...orders.map((o) => o.userId), ...holdings.map((h) => h.userId)])];
  const accounts = await tx.select().from(playAccounts).where(inArray(playAccounts.userId, ids));
  const state = emptyState();
  state.sequence = market.sequence;
  state.markets[marketId] = terms;
  state.orders = orders.map(toOrder);
  state.holdings = holdings.map((h) => ({
    userId: h.userId,
    marketId,
    outcome: h.outcome as Outcome,
    available: h.available,
    reserved: h.reserved,
  }));
  const at = now.getTime();
  for (const a of accounts) {
    const reserved = orders
      .filter((o) => o.userId === a.userId && o.direction === "buy")
      .reduce((n, o) => n + o.remaining * o.price, 0);
    state.journal.push({
      id: `seed:${a.userId}`,
      kind: "seed",
      at,
      postings: [
        { account: "custody:settled", cents: -(a.available + reserved) },
        { account: `user:${a.userId}:available`, cents: a.available },
        { account: `user:${a.userId}:reserved`, cents: reserved },
      ].filter((p) => p.cents !== 0),
    });
  }
  if (market.escrow)
    state.journal.push({
      id: `seed:escrow`,
      kind: "seed",
      at,
      postings: [
        { account: "custody:settled", cents: -market.escrow },
        { account: `escrow:${marketId}`, cents: market.escrow },
      ],
    });
  return { state, before: structuredClone(state), seeds: state.journal.length };
}

/** No contracts the market maker holds minus Yes contracts. */
function houseNet(state: State, marketId: string) {
  const held = (o: Outcome) =>
    state.holdings
      .filter((h) => h.userId === HOUSE_ID && h.marketId === marketId && h.outcome === o)
      .reduce((n, h) => n + h.available + h.reserved, 0);
  return held("no") - held("yes");
}

/** Cancels the market maker's resting bids and posts fresh ones around its new price. */
function requote(original: State, marketId: string, at: number): State {
  let state = original;
  const terms = state.markets[marketId];
  if (!terms || terms.status !== "open" || at >= terms.cutoff) return state;
  for (let round = 0; round < 3; round++) {
    for (const o of state.orders.filter((o) => o.userId === HOUSE_ID && o.marketId === marketId && o.status === "open"))
      state = cancelOrder(state, HOUSE_ID, o.id, randomUUID(), at);
    const fills = state.fills.length;
    for (const q of makerQuotes(houseNet(state, marketId)))
      state = placeOrder(
        state,
        HOUSE_ID,
        { id: randomUUID(), marketId, outcome: q.outcome, direction: "buy", price: q.price, quantity: q.quantity },
        at,
      );
    // Its own bids met a member's resting order, so its price moved: quote again.
    if (state.fills.length === fills) break;
  }
  return state;
}

type ContractLeg = { userId: string; outcome: Outcome; delta: number; orderId: string | null };

function fillLegs(state: State, fill: Fill): ContractLeg[] {
  const maker = state.orders.find((o) => o.id === fill.makerId)!,
    taker = state.orders.find((o) => o.id === fill.takerId)!;
  if (fill.kind === "pair")
    return [
      { userId: maker.userId, outcome: maker.outcome, delta: fill.quantity, orderId: maker.id },
      { userId: taker.userId, outcome: taker.outcome, delta: fill.quantity, orderId: taker.id },
    ];
  const buyer = maker.direction === "buy" ? maker : taker,
    seller = buyer === maker ? taker : maker;
  return [
    { userId: buyer.userId, outcome: fill.outcome, delta: fill.quantity, orderId: buyer.id },
    { userId: seller.userId, outcome: fill.outcome, delta: -fill.quantity, orderId: seller.id },
  ];
}

/** Writes what the engine changed in the slice. */
async function persist(tx: Database, marketId: string, slice: Slice, after: State, now: Date, extraLegs: ContractLeg[] = []) {
  const { before, seeds } = slice;
  const totals = new Map<string, { a: number; r: number }>();
  const ledger: (typeof playLedger.$inferInsert)[] = [];
  let escrow = 0;
  for (const entry of after.journal.slice(seeds)) {
    const per = new Map<string, { a: number; r: number }>();
    for (const p of entry.postings) {
      const m = /^user:([^:]+):(available|reserved)$/.exec(p.account);
      if (m) {
        const d = per.get(m[1]) ?? { a: 0, r: 0 };
        if (m[2] === "available") d.a += p.cents;
        else d.r += p.cents;
        per.set(m[1], d);
      } else if (p.account === `escrow:${marketId}`) escrow += p.cents;
      else throw new Error("Unexpected play account.");
    }
    for (const [userId, d] of per) {
      ledger.push({ userId, kind: entry.kind, availableDelta: d.a, reservedDelta: d.r, marketId, ref: entry.id, at: now });
      const t = totals.get(userId) ?? { a: 0, r: 0 };
      t.a += d.a;
      t.r += d.r;
      totals.set(userId, t);
    }
  }
  if (ledger.length) await tx.insert(playLedger).values(ledger);
  for (const [userId, d] of totals)
    if (d.a || d.r)
      await tx
        .update(playAccounts)
        .set({ available: sql`${playAccounts.available} + ${d.a}`, reserved: sql`${playAccounts.reserved} + ${d.r}` })
        .where(eq(playAccounts.userId, userId));

  const prior = new Map(before.orders.map((o) => [o.id, o]));
  const untouchedHouse = (o: Order) => o.userId === HOUSE_ID && o.status === "cancelled" && o.remaining === o.quantity;
  for (const o of after.orders) {
    const was = prior.get(o.id);
    if (!was) {
      if (untouchedHouse(o)) continue;
      await tx.insert(playOrders).values({
        id: o.id,
        userId: o.userId,
        marketId,
        outcome: o.outcome,
        direction: o.direction,
        price: o.price,
        quantity: o.quantity,
        remaining: o.remaining,
        sequence: o.sequence,
        status: o.status,
        createdAt: new Date(o.createdAt),
      });
    } else if (was.remaining !== o.remaining || was.status !== o.status) {
      if (untouchedHouse(o)) await tx.delete(playOrders).where(eq(playOrders.id, o.id));
      else await tx.update(playOrders).set({ remaining: o.remaining, status: o.status }).where(eq(playOrders.id, o.id));
    }
  }

  const legs = [...extraLegs];
  for (const f of after.fills) {
    await tx.insert(playFills).values({
      id: f.id,
      marketId,
      makerOrderId: f.makerId,
      takerOrderId: f.takerId,
      makerUserId: f.makerUserId,
      takerUserId: f.takerUserId,
      outcome: f.outcome,
      price: f.price,
      quantity: f.quantity,
      kind: f.kind,
      at: new Date(f.at),
    });
    legs.push(...fillLegs(after, f));
  }
  if (legs.length)
    await tx.insert(playContractChanges).values(legs.map((l) => ({ ...l, marketId, at: now })));

  const key = (h: Holding) => `${h.userId}:${h.outcome}`;
  const held = new Map(before.holdings.map((h) => [key(h), h]));
  for (const h of after.holdings) {
    const was = held.get(key(h));
    if (was && was.available === h.available && was.reserved === h.reserved) continue;
    await tx
      .insert(playHoldings)
      .values({ userId: h.userId, marketId, outcome: h.outcome, available: h.available, reserved: h.reserved })
      .onConflictDoUpdate({
        target: [playHoldings.userId, playHoldings.marketId, playHoldings.outcome],
        set: { available: h.available, reserved: h.reserved },
      });
  }
  const terms = after.markets[marketId];
  await tx
    .update(playMarkets)
    .set({
      escrow: sql`${playMarkets.escrow} + ${escrow}`,
      sequence: after.sequence,
      ...(terms.status === "settled" || terms.status === "void" ? { status: terms.status, outcome: terms.outcome ?? null } : {}),
      updatedAt: now,
    })
    .where(eq(playMarkets.marketId, marketId));
}

async function pricePoint(tx: Database, marketId: string, yesCents: number, now: Date) {
  const [last] = await tx
    .select({ yesCents: playPricePoints.yesCents })
    .from(playPricePoints)
    .where(eq(playPricePoints.marketId, marketId))
    .orderBy(desc(playPricePoints.at))
    .limit(1);
  if (last?.yesCents !== yesCents) await tx.insert(playPricePoints).values({ marketId, yesCents, at: now });
}

export type PlayOrderInput = {
  id: string;
  marketId: string;
  outcome: Outcome;
  direction: "buy" | "sell";
  price: number;
  quantity: number;
};

/** Cents a member has at risk in one market: open buy orders plus what they paid, net of sales, for what they hold. */
export async function atRisk(tx: Database, userId: string, marketId: string) {
  const [[orders], [spent]] = await Promise.all([
    tx
      .select({ cents: sql<string>`coalesce(sum(${playOrders.remaining} * ${playOrders.price}), 0)` })
      .from(playOrders)
      .where(and(eq(playOrders.userId, userId), eq(playOrders.marketId, marketId), eq(playOrders.status, "open"), eq(playOrders.direction, "buy"))),
    tx
      .select({ cents: sql<string>`coalesce(-sum(${playLedger.availableDelta} + ${playLedger.reservedDelta}), 0)` })
      .from(playLedger)
      .where(
        and(
          eq(playLedger.userId, userId),
          eq(playLedger.marketId, marketId),
          inArray(playLedger.kind, ["pair_execution", "contract_transfer"]),
        ),
      ),
  ]);
  return Number(orders.cents) + Math.max(0, Number(spent.cents));
}

function validInput(input: unknown): input is PlayOrderInput {
  const i = input as PlayOrderInput;
  return (
    !!i &&
    isUuid(i.id) &&
    isUuid(i.marketId) &&
    (i.outcome === "yes" || i.outcome === "no") &&
    (i.direction === "buy" || i.direction === "sell") &&
    Number.isSafeInteger(i.price) &&
    i.price >= 1 &&
    i.price <= 99 &&
    Number.isSafeInteger(i.quantity) &&
    i.quantity >= 1 &&
    i.quantity <= 1_000_000
  );
}

/** A member's limit order, matched Kalshi's way; the market maker then re-quotes. */
export async function placePlayOrder(db: Database, userId: string, input: unknown, clock: () => Date = () => new Date()) {
  if (!validInput(input)) throw new PlayError("INVALID_ORDER", MESSAGES.INVALID_ORDER);
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Database;
    const now = clock();
    await activeMember(tx, userId);
    const [existing] = await tx.select().from(playOrders).where(eq(playOrders.id, input.id));
    if (existing) {
      if (existing.userId !== userId) throw new PlayError("DUPLICATE", "Reload and try again.");
      return { orderId: existing.id, filled: existing.quantity - existing.remaining };
    }
    await playableMarket(tx, input.marketId);
    const terms = await playTerms(tx, input.marketId);
    if (terms.insiders.includes(userId)) throw new PlayError("CONFLICT", MESSAGES.CONFLICT);
    await ensureAccount(tx, userId, now);
    await ensureAccount(tx, HOUSE_ID, now);
    const market = await lockMarket(tx, input.marketId);
    if (market.status !== "open") throw new PlayError("MARKET_CLOSED", MESSAGES.MARKET_CLOSED);
    await tx.select().from(playAccounts).where(eq(playAccounts.userId, userId)).for("update");
    if (input.direction === "buy") {
      const risk = await atRisk(tx, userId, input.marketId);
      if (risk + input.price * input.quantity > PLAY.perMarketLimitCents)
        throw new PlayError(
          "OVER_MARKET_LIMIT",
          `You can have at most $${PLAY.perMarketLimitCents / 100} at risk in one market. You have $${((PLAY.perMarketLimitCents - Math.min(risk, PLAY.perMarketLimitCents)) / 100).toFixed(2)} left here.`,
        );
    }
    const slice = await loadSlice(tx, market, terms, [userId], now);
    const at = now.getTime();
    let state = placeOrder(slice.state, userId, input, at);
    state = requote(state, input.marketId, at);
    await persist(tx, input.marketId, slice, state, now);
    await pricePoint(tx, input.marketId, fairCents(houseNet(state, input.marketId)), now);
    const traders = new Set(state.fills.flatMap((f) => [f.makerUserId, f.takerUserId]).filter((u) => u !== HOUSE_ID));
    await qualifyReferrals(tx, [...traders], now);
    const mine = state.orders.find((o) => o.id === input.id)!;
    return { orderId: input.id, filled: mine.quantity - mine.remaining };
  });
}

export async function cancelPlayOrder(db: Database, userId: string, orderId: string) {
  if (!isUuid(orderId)) throw new PlayError("NOT_FOUND", "Reload the order and try again.");
  return db.transaction(async (raw) => {
    const tx = raw as unknown as Database;
    const now = new Date();
    const [order] = await tx.select().from(playOrders).where(eq(playOrders.id, orderId));
    if (!order || order.userId !== userId) throw new PlayError("NOT_FOUND", "This order is unavailable.");
    if (order.status !== "open") return { orderId };
    const market = await lockMarket(tx, order.marketId);
    const terms = await playTerms(tx, order.marketId);
    const slice = await loadSlice(tx, market, terms, [userId], now);
    const state = cancelOrder(slice.state, userId, orderId, randomUUID(), now.getTime());
    await persist(tx, order.marketId, slice, state, now);
    return { orderId };
  });
}

/** Posts the market maker's first quotes on real open markets that have none. Safe to repeat. */
export async function ensureQuoted(db: Database, marketIds: readonly string[], now: Date = new Date()) {
  for (const marketId of marketIds) {
    try {
      await db.transaction(async (raw) => {
        const tx = raw as unknown as Database;
        await playableMarket(tx, marketId);
        const terms = await playTerms(tx, marketId);
        if (terms.status !== "open" || now.getTime() >= terms.cutoff) return;
        await ensureAccount(tx, HOUSE_ID, now);
        const market = await lockMarket(tx, marketId);
        if (market.status !== "open") return;
        const slice = await loadSlice(tx, market, terms, [], now);
        const state = requote(slice.state, marketId, now.getTime());
        await persist(tx, marketId, slice, state, now);
        await pricePoint(tx, marketId, fairCents(houseNet(state, marketId)), now);
      });
    } catch {
      // A market that can't be quoted stays without the market maker; trading it still works.
    }
  }
}

/**
 * Settles or voids play positions when the owner settles a market. Called by
 * the market lifecycle inside its transaction, beside the closed USD exchange.
 * Winning contracts pay $1, losing ones nothing; a void pays 50¢ per contract
 * (every pair holds $1), the exchange's rule since 2026-10-20.
 */
export async function settlePlayMarket(tx: Database, marketId: string, outcome: Outcome | "void", now: Date) {
  const [exists] = await tx.select().from(playMarkets).where(eq(playMarkets.marketId, marketId));
  if (!exists) return;
  const market = await lockMarket(tx, marketId);
  if (market.status !== "open") return;
  const terms = { ...(await playTerms(tx, marketId)), status: "closed" as const };
  const slice = await loadSlice(tx, market, terms, [], now);
  const state = settle(slice.state, marketId, outcome, "final", Math.max(now.getTime(), outcome === "void" ? 0 : terms.cutoff));
  const legs: ContractLeg[] = slice.before.holdings
    .filter((h) => h.available + h.reserved > 0)
    .map((h) => ({ userId: h.userId, outcome: h.outcome, delta: -(h.available + h.reserved), orderId: null }));
  await persist(tx, marketId, slice, state, now, legs);
  if (outcome !== "void") await pricePoint(tx, marketId, outcome === "yes" ? 100 : 0, now);
}

/** Records who invited a new member, from the referral link they arrived by. */
export async function recordReferral(db: Database, refereeId: string, handle: string | undefined, now: Date = new Date()) {
  if (!handle || !/^[a-z0-9_]{3,24}$/.test(handle)) return false;
  const [[referrer], [referee]] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.handle, handle)),
    db.select().from(profiles).where(eq(profiles.id, refereeId)),
  ]);
  if (!referrer || !referee || referrer.id === refereeId || isInactive(referrer) || !referrer.adultConfirmedAt) return false;
  // Only a new account counts: created in the last two weeks.
  if (now.getTime() - referee.createdAt.getTime() > 14 * 86_400_000) return false;
  const [made] = await db
    .insert(playReferrals)
    .values({ refereeId, referrerId: referrer.id, createdAt: now })
    .onConflictDoNothing()
    .returning();
  return !!made;
}

async function grant(tx: Database, userId: string, kind: string, cents: number, ref: string, now: Date) {
  await tx.insert(playLedger).values({ userId, kind, availableDelta: cents, reservedDelta: 0, ref, at: now });
  await tx
    .update(playAccounts)
    .set({ available: sql`${playAccounts.available} + ${cents}` })
    .where(eq(playAccounts.userId, userId));
}

/** Pays referral bonuses once a referred member has traded enough (DECISIONS.md 2026-12-01). */
export async function qualifyReferrals(tx: Database, userIds: string[], now: Date) {
  if (!userIds.length) return;
  const pending = await tx
    .select()
    .from(playReferrals)
    .where(and(inArray(playReferrals.refereeId, userIds), isNull(playReferrals.qualifiedAt)))
    .for("update");
  const r = PLAY.referral;
  for (const ref of pending) {
    const [count] = await tx
      .select({
        orders: sql<string>`count(distinct ${playContractChanges.orderId})`,
        markets: sql<string>`count(distinct ${playContractChanges.marketId})`,
      })
      .from(playContractChanges)
      .where(and(eq(playContractChanges.userId, ref.refereeId), isNotNull(playContractChanges.orderId)));
    if (Number(count.orders) < r.ordersToQualify || Number(count.markets) < r.marketsToQualify) continue;
    await grant(tx, ref.refereeId, "referral_welcome", r.refereeCents, `referral:${ref.refereeId}:welcome`, now);
    const [referrer] = await tx.select().from(profiles).where(eq(profiles.id, ref.referrerId));
    const [paid] = await tx
      .select({ n: sql<string>`count(*)` })
      .from(playReferrals)
      .where(and(eq(playReferrals.referrerId, ref.referrerId), gte(playReferrals.paidAt, monthStart(monthOf(now)))));
    let unpaidReason: string | null = null;
    if (!referrer || isInactive(referrer)) unpaidReason = "referrer_inactive";
    else if (Number(paid.n) >= r.paidPerMonth) unpaidReason = "monthly_cap";
    else {
      await ensureAccount(tx, ref.referrerId, now);
      await grant(tx, ref.referrerId, "referral_bonus", r.referrerCents, `referral:${ref.refereeId}:bonus`, now);
    }
    await tx
      .update(playReferrals)
      .set({ qualifiedAt: now, paidAt: unpaidReason ? null : now, unpaidReason })
      .where(eq(playReferrals.refereeId, ref.refereeId));
  }
}

// ——— Reads ———

const statusOf = (m: typeof markets.$inferSelect): Terms["status"] =>
  m.pausedAt
    ? "paused"
    : m.status === "open"
      ? "open"
      : m.status === "settled"
        ? "settled"
        : m.status === "cancelled"
          ? "void"
          : "closed";

/**
 * Open orders and fills for these markets, shaped like the exchange's state so
 * the existing quote, chart and volume code reads it unchanged. Read-only: the
 * market maker quotes when the owner opens or changes a market, and daily.
 */
export async function readPlayMarkets(db: Database, ids: readonly string[]): Promise<State> {
  const state = emptyState();
  const wanted = ids.filter(isUuid);
  if (!wanted.length) return state;
  const [rows, orders, fills] = await Promise.all([
    db.select().from(markets).where(inArray(markets.id, wanted)),
    db.select().from(playOrders).where(and(inArray(playOrders.marketId, wanted), eq(playOrders.status, "open"))),
    db.select().from(playFills).where(inArray(playFills.marketId, wanted)).orderBy(playFills.at, playFills.id),
  ]);
  for (const m of rows)
    state.markets[m.id] = {
      id: m.id,
      cutoff: (m.tradingClosedAt ?? m.deadlineAt).getTime(),
      resultsDeadline: m.evidenceDeadlineAt.getTime(),
      source: "",
      yes: "",
      no: "",
      status: statusOf(m),
      insiders: [],
    };
  state.orders = orders.map(toOrder);
  state.fills = fills.map(toFill);
  return state;
}

const toFill = (f: typeof playFills.$inferSelect): Fill => ({
  id: f.id,
  marketId: f.marketId,
  makerId: f.makerOrderId,
  takerId: f.takerOrderId,
  makerUserId: f.makerUserId,
  takerUserId: f.takerUserId,
  outcome: f.outcome as Outcome,
  price: f.price,
  quantity: f.quantity,
  kind: f.kind as Fill["kind"],
  at: f.at.getTime(),
});

/** A member's play balance. Before their account opens, it shows the $10,000 it will open with. */
export async function readPlayFunds(db: Database, userId: string) {
  if (!isUuid(userId)) return { available: 0, reserved: 0, opened: false };
  const [a] = await db.select().from(playAccounts).where(eq(playAccounts.userId, userId));
  return a ? { available: a.available, reserved: a.reserved, opened: true } : { available: PLAY.startingCents, reserved: 0, opened: false };
}

/** A member's open orders, holdings and recent fills. */
export async function readPlayPortfolio(db: Database, userId: string) {
  const [funds, orders, holdings, fills] = await Promise.all([
    readPlayFunds(db, userId),
    db.select().from(playOrders).where(and(eq(playOrders.userId, userId), eq(playOrders.status, "open"))),
    db.select().from(playHoldings).where(eq(playHoldings.userId, userId)),
    db
      .select()
      .from(playFills)
      .where(or(eq(playFills.makerUserId, userId), eq(playFills.takerUserId, userId)))
      .orderBy(desc(playFills.at))
      .limit(50),
  ]);
  return {
    funds,
    orders: orders.map(toOrder),
    holdings: holdings
      .filter((h) => h.available + h.reserved > 0)
      .map((h) => ({ userId, marketId: h.marketId, outcome: h.outcome as Outcome, available: h.available, reserved: h.reserved })),
    fills: fills.map(toFill),
  };
}

export async function readPlayHoldings(db: Database, userId: string, marketId: string) {
  if (!isUuid(userId) || !isUuid(marketId)) return [];
  return db.select().from(playHoldings).where(and(eq(playHoldings.userId, userId), eq(playHoldings.marketId, marketId)));
}

/** Real open markets, for the daily re-quote. */
export async function quotableMarketIds(db: Database) {
  const rows = await db
    .select({ id: markets.id })
    .from(markets)
    .where(and(eq(markets.status, "open"), eq(markets.isSample, false), eq(markets.listed, true), isNotNull(markets.approvedAt), isNotNull(markets.startupId)));
  return rows.map((r) => r.id);
}

/** A member's referral numbers for their account page. */
export async function readReferrals(db: Database, userId: string, now: Date = new Date()) {
  const rows = await db.select().from(playReferrals).where(eq(playReferrals.referrerId, userId));
  const start = monthStart(monthOf(now)).getTime();
  return {
    invited: rows.length,
    paidThisMonth: rows.filter((r) => r.paidAt && r.paidAt.getTime() >= start).length,
  };
}

/** A new member's play account and, if they came by a referral link, who invited them. */
export async function openPlayAccount(db: Database, userId: string, referrerHandle: string | undefined, now: Date = new Date()) {
  await db.transaction(async (raw) => {
    await ensureAccount(raw as unknown as Database, userId, now);
  });
  await recordReferral(db, userId, referrerHandle, now);
}
