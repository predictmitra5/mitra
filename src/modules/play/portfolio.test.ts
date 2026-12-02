import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { provisionAccount } from "@/modules/account/provision";
import { insertStartup, openStartupMarket } from "@/test/markets";
import { ticks } from "@/app/portfolio/value-chart";
import { PLAY } from "./config";
import { ensureQuoted, placePlayOrder, readPlayFunds } from "./store";
import { rangeStart, readPortfolio, samples, valueAt, VALUE_RANGES } from "./portfolio";

const DAY = 86_400_000;

describe("value history", () => {
  const ledger = [
    { at: 0, cents: 1_000_000 },
    { at: 100, cents: -50_000 },
  ];
  const changes = [{ at: 100, marketId: "m", outcome: "yes", delta: 1_000 }];
  const prices = new Map([["m", [{ at: 0, cents: 50 }, { at: 200, cents: 70 }]]]);

  it("values cash and contracts at the price in force at that moment", () => {
    expect(valueAt(50, ledger, changes, prices)).toBe(1_000_000);
    expect(valueAt(150, ledger, changes, prices)).toBe(1_000_000);
    expect(valueAt(250, ledger, changes, prices)).toBe(950_000 + 70_000);
  });

  it("starts each range no earlier than the account", () => {
    const now = Date.UTC(2026, 11, 1, 12);
    expect(rangeStart("1W", now, now - 30 * DAY)).toBe(now - 7 * DAY);
    expect(rangeStart("1Y", now, now - 30 * DAY)).toBe(now - 30 * DAY);
    expect(rangeStart("ALL", now, now - 3 * DAY)).toBe(now - 3 * DAY);
    expect(rangeStart("YTD", now, 0)).toBe(Date.UTC(2026, 0, 1, 5));
  });

  it("samples evenly and ends now", () => {
    const s = samples(0, 900, 10);
    expect(s).toHaveLength(10);
    expect(s[0]).toBe(0);
    expect(s.at(-1)).toBe(900);
  });

  it("picks round gridlines that cover the values", () => {
    const t = ticks(1_000_000, 1_048_000);
    expect(t[0]).toBeLessThanOrEqual(1_000_000);
    expect(t.at(-1)).toBeGreaterThanOrEqual(1_048_000);
    expect(t.length).toBeGreaterThanOrEqual(2);
    expect(ticks(500, 500).length).toBeGreaterThanOrEqual(2);
  });
});

describe("readPortfolio", () => {
  const memory = new PGlite(),
    db = drizzle(memory, { schema }),
    owner = randomUUID(),
    alice = randomUUID();
  let market: string;
  beforeAll(async () => {
    for (const migration of readMigrationFiles({ migrationsFolder: "./drizzle" }))
      for (const statement of migration.sql) await db.execute(sql.raw(statement));
    await provisionAccount(db, owner, { displayName: "Owner", handle: "owner", adultConfirmed: true });
    await provisionAccount(db, alice, { displayName: "Alice", handle: "alice", adultConfirmed: true });
    await db.update(schema.profiles).set({ isOwner: 1 }).where(sql`${schema.profiles.id} = ${owner}`);
    const { startup } = await insertStartup(db, new Date());
    market = (await openStartupMarket(db, owner, new Date(), { startupId: startup.id })).id;
    await ensureQuoted(db, [market]);
  }, 60000);
  afterAll(() => memory.close());

  it("shows $10,000, flat, before the account opens", async () => {
    const p = await readPortfolio(db, alice);
    expect(p.opened).toBe(false);
    expect(p.valueCents).toBe(PLAY.startingCents);
    for (const r of VALUE_RANGES) expect(p.history[r].every((x) => x.cents === PLAY.startingCents)).toBe(true);
  });

  it("adds positions at the market maker's price and ends every range at the headline value", async () => {
    await placePlayOrder(db, alice, { id: randomUUID(), marketId: market, outcome: "yes", direction: "buy", price: 60, quantity: 500 });
    const p = await readPortfolio(db, alice);
    const funds = await readPlayFunds(db, alice);
    expect(p.opened).toBe(true);
    expect(p.positions).toHaveLength(1);
    expect(p.positions[0]).toMatchObject({ marketId: market, outcome: "yes", contracts: 500 });
    expect(p.valueCents).toBe(funds.available + funds.reserved + p.positions[0].valueCents);
    for (const r of VALUE_RANGES) expect(p.history[r].at(-1)!.cents).toBe(p.valueCents);
    // Buying at the offer and valuing at the market maker's price costs about the spread, not more.
    expect(Math.abs(p.valueCents - PLAY.startingCents)).toBeLessThan(5_000);
  });
});
