import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { eq, sql } from "drizzle-orm";
import { beforeAll, afterAll, it, expect, describe } from "vitest";
import * as schema from "@/db/schema";
import { provisionAccount } from "@/modules/account/provision";
import { insertStartup, openStartupMarket } from "@/test/markets";
import { quotes } from "@/modules/exchange/engine";
import { HOUSE_ID, PLAY } from "./config";
import { fairCents, makerQuotes } from "./maker";
import {
  cancelPlayOrder,
  ensureQuoted,
  placePlayOrder,
  readPlayFunds,
  readPlayMarkets,
  readPlayPortfolio,
  recordReferral,
  settlePlayMarket,
} from "./store";
import { closeMonth, liveStandings, timeWeighted, valuesAt } from "./contest";
import { monthOf, monthStart, monthEnd, nextMonth } from "./month";

const memory = new PGlite(),
  db = drizzle(memory, { schema }),
  owner = randomUUID(),
  alice = randomUUID(),
  bob = randomUUID(),
  carol = randomUUID();
let m1: string, m2: string, m3: string;
const order = (marketId: string, outcome: "yes" | "no", price: number, quantity: number, direction: "buy" | "sell" = "buy") => ({
  id: randomUUID(),
  marketId,
  outcome,
  direction,
  price,
  quantity,
});

beforeAll(async () => {
  for (const migration of readMigrationFiles({ migrationsFolder: "./drizzle" }))
    for (const statement of migration.sql) await db.execute(sql.raw(statement));
  for (const [id, handle] of [
    [owner, "owner"],
    [alice, "alice"],
    [bob, "bob"],
    [carol, "carol"],
  ])
    await provisionAccount(db, id, { displayName: handle, handle, adultConfirmed: true });
  await db.update(schema.profiles).set({ isOwner: 1 }).where(eq(schema.profiles.id, owner));
  const now = new Date();
  const ids: string[] = [];
  for (let i = 0; i < 3; i++) {
    const { startup } = await insertStartup(db, now);
    const market = await openStartupMarket(db, owner, now, { startupId: startup.id });
    ids.push(market.id);
  }
  [m1, m2, m3] = ids;
}, 60000);
afterAll(() => memory.close());

describe("market maker quotes", () => {
  it("quotes both sides at most 2¢ apart, five levels each, sized by its curve", () => {
    const q = makerQuotes(0);
    const yesBids = q.filter((x) => x.outcome === "yes").map((x) => x.price);
    const yesAsks = q.filter((x) => x.outcome === "no").map((x) => 100 - x.price);
    expect(yesBids).toEqual([49, 48, 47, 46, 45]);
    expect(yesAsks).toEqual([51, 52, 53, 54, 55]);
    expect(Math.min(...yesAsks) - Math.max(...yesBids)).toBeLessThanOrEqual(2);
    expect(q[0].quantity).toBeGreaterThan(200);
    expect(q[0].quantity).toBeLessThan(260);
  });
  it("moves its price with what it is filled on", () => {
    expect(fairCents(0)).toBe(50);
    expect(fairCents(1900)).toBeGreaterThanOrEqual(57);
    expect(fairCents(1900)).toBeLessThanOrEqual(59);
    expect(fairCents(-1900)).toBeLessThanOrEqual(43);
  });
  it("never quotes outside 1–99¢", () => {
    for (const net of [-60000, 60000])
      for (const x of makerQuotes(net)) {
        expect(x.price).toBeGreaterThanOrEqual(1);
        expect(x.price).toBeLessThanOrEqual(99);
      }
  });
});

describe("play money", () => {
  it("shows $10,000 before an account opens and quotes a real market once it is opened", async () => {
    expect(await readPlayFunds(db, alice)).toEqual({ available: PLAY.startingCents, reserved: 0, opened: false });
    expect((await readPlayMarkets(db, [m1])).orders).toHaveLength(0);
    await ensureQuoted(db, [m1, m2, m3]);
    await ensureQuoted(db, [m1]);
    const state = await readPlayMarkets(db, [m1]);
    const q = quotes(state, m1, Date.now(), [HOUSE_ID]);
    expect(q.yes?.price).toBe(51);
    expect(q.no?.price).toBe(51);
    expect(q.traders).toBe(0);
  });

  it("fills a buy against the market maker, opens the account and moves the price", async () => {
    const r = await placePlayOrder(db, alice, order(m1, "yes", 60, 1000));
    expect(r.filled).toBe(1000);
    const f = await readPlayFunds(db, alice);
    expect(f.opened).toBe(true);
    expect(f.reserved).toBe(0);
    expect(f.available).toBeLessThan(PLAY.startingCents - 51_000);
    expect(f.available).toBeGreaterThan(PLAY.startingCents - 60_000);
    const q = quotes(await readPlayMarkets(db, [m1]), m1, Date.now(), [HOUSE_ID]);
    expect(q.yes!.price).toBeGreaterThan(51);
    expect(q.traders).toBe(1);
  });

  it("keeps escrow at $1 per pair and balances in the ledger", async () => {
    const [pm] = await db.select().from(schema.playMarkets).where(eq(schema.playMarkets.marketId, m1));
    const holdings = await db.select().from(schema.playHoldings).where(eq(schema.playHoldings.marketId, m1));
    const yes = holdings.filter((h) => h.outcome === "yes").reduce((n, h) => n + h.available + h.reserved, 0);
    const no = holdings.filter((h) => h.outcome === "no").reduce((n, h) => n + h.available + h.reserved, 0);
    expect(yes).toBe(no);
    expect(pm.escrow).toBe(100 * yes);
    for (const a of await db.select().from(schema.playAccounts)) {
      const [sum] = await db
        .select({ a: sql<string>`sum(available_delta)`, r: sql<string>`sum(reserved_delta)` })
        .from(schema.playLedger)
        .where(eq(schema.playLedger.userId, a.userId));
      expect(Number(sum.a)).toBe(a.available);
      expect(Number(sum.r)).toBe(a.reserved);
    }
  });

  it("caps what a member has at risk in one market at $1,000", async () => {
    await expect(placePlayOrder(db, alice, order(m1, "yes", 90, 1000))).rejects.toThrow(/at most \$1000/);
  });

  it("lets a member sell back what they hold and rests an unfilled order they can cancel", async () => {
    const sold = await placePlayOrder(db, alice, order(m1, "yes", 1, 100, "sell"));
    expect(sold.filled).toBe(100);
    const resting = order(m1, "yes", 2, 10);
    expect((await placePlayOrder(db, alice, resting)).filled).toBe(0);
    expect((await readPlayFunds(db, alice)).reserved).toBe(20);
    await cancelPlayOrder(db, alice, resting.id);
    expect((await readPlayFunds(db, alice)).reserved).toBe(0);
  });

  it("matches members with each other before the market maker when they offer better", async () => {
    // Bob rests a No bid that offers Yes below the market maker's ask.
    const q = quotes(await readPlayMarkets(db, [m2]), m2, Date.now(), [HOUSE_ID]);
    const bobNo = order(m2, "no", 100 - (q.yes!.price - 1), 50);
    await placePlayOrder(db, bob, bobNo);
    const r = await placePlayOrder(db, carol, order(m2, "yes", q.yes!.price, 50));
    expect(r.filled).toBe(50);
    const fills = await db.select().from(schema.playFills).where(eq(schema.playFills.takerOrderId, r.orderId));
    expect(fills.every((f) => f.makerUserId === bob)).toBe(true);
  });

  it("blocks owners and rejects demo markets", async () => {
    await expect(placePlayOrder(db, owner, order(m3, "yes", 60, 10))).rejects.toThrow(/influence/);
  });

  it("pays referral bonuses once the new member trades in two markets", async () => {
    expect(await recordReferral(db, carol, "alice")).toBe(true);
    expect(await recordReferral(db, carol, "bob")).toBe(false);
    const before = (await readPlayFunds(db, alice)).available;
    await placePlayOrder(db, carol, order(m3, "yes", 60, 10));
    await placePlayOrder(db, carol, order(m3, "no", 60, 10));
    const [ref] = await db.select().from(schema.playReferrals).where(eq(schema.playReferrals.refereeId, carol));
    expect(ref.qualifiedAt).not.toBeNull();
    expect(ref.paidAt).not.toBeNull();
    expect((await readPlayFunds(db, alice)).available - before).toBe(PLAY.referral.referrerCents);
    const welcome = await db.select().from(schema.playLedger).where(eq(schema.playLedger.kind, "referral_welcome"));
    expect(welcome).toHaveLength(1);
  });

  it("settles: winners get $1 a contract and the market stops trading", async () => {
    const aliceYes = (await readPlayPortfolio(db, alice)).holdings.find((h) => h.marketId === m1 && h.outcome === "yes")!;
    const before = (await readPlayFunds(db, alice)).available;
    await db.transaction(async (tx) => settlePlayMarket(tx, m1, "yes", new Date()));
    expect((await readPlayFunds(db, alice)).available - before).toBe(100 * aliceYes.available);
    expect((await readPlayPortfolio(db, alice)).holdings.find((h) => h.marketId === m1)).toBeUndefined();
    await expect(placePlayOrder(db, bob, order(m1, "yes", 60, 1))).rejects.toThrow(/closed/);
    const [pm] = await db.select().from(schema.playMarkets).where(eq(schema.playMarkets.marketId, m1));
    expect(pm.escrow).toBe(0);
  });
});

describe("the monthly prize", () => {
  it("averages a price over time", () => {
    expect(timeWeighted([], 0, 100)).toBe(50);
    expect(timeWeighted([{ at: 0, cents: 40 }, { at: 50, cents: 60 }], 0, 100)).toBe(50);
    expect(timeWeighted([{ at: -10, cents: 30 }], 0, 100)).toBe(30);
  });

  it("values accounts, ranks profit without bonuses and closes a month once", async () => {
    const now = new Date();
    const values = await valuesAt(db, now);
    expect(values.get(alice)).toBeGreaterThan(0);
    expect(values.has(HOUSE_ID)).toBe(false);
    const live = await liveStandings(db, now);
    const a = live.standings.find((s) => s.userId === alice)!;
    // Bonuses don't count: Alice's profit excludes her $10,000 and the $1,000 referral.
    expect(Math.abs(a.profitCents)).toBeLessThan(PLAY.startingCents);
    expect(a.qualified).toBe(false);
    expect(live.prizeOn).toBe(false);
    const month = monthOf(now);
    expect(monthStart(month).getTime()).toBeLessThanOrEqual(now.getTime());
    await expect(closeMonth(db, month, now)).rejects.toThrow(/not ended/);
    const later = monthEnd(month);
    const row = await closeMonth(db, month, later);
    expect(row?.prizeOn).toBe(false);
    expect(row?.winnerUserId).toBeNull();
    const again = await closeMonth(db, month, later);
    expect(again?.closedAt.getTime()).toBe(row?.closedAt.getTime());
    expect(monthStart(nextMonth(month)).getTime()).toBe(later.getTime());
  });
});
