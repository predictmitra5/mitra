/*
 * Play money and the monthly prize, decided by the owner on 2026-12-01
 * (docs/DECISIONS.md). Amounts are play-dollar cents. Change numbers here, not
 * where they are used.
 */
export const PLAY = {
  /** $10,000 when a member's play account opens. */
  startingCents: 1_000_000,
  /** At risk per member per market: open buy orders plus net cost of holdings. */
  perMarketLimitCents: 100_000,
  referral: {
    referrerCents: 100_000,
    refereeCents: 50_000,
    /** The new member qualifies after filled orders… */
    ordersToQualify: 3,
    /** …in at least this many real markets. */
    marketsToQualify: 2,
    paidPerMonth: 10,
    cookie: "mitra_ref",
    cookieDays: 30,
  },
  contest: {
    prizeDollars: 500,
    timeZone: "America/New_York",
    minOrders: 10,
    minMarkets: 3,
    /** An active trader for the unlock: this many filled orders in the month. */
    activeOrders: 3,
    unlockTraders: 300,
    unlockVolumeCents: 150_000_000,
    /** Positions are valued at the market maker's average price over the month's last day. */
    valuationWindowMs: 24 * 3_600_000,
  },
} as const;

/** The Mitra market maker (designated liquidity provider). A house account with no profile. */
export const HOUSE_ID = "00000000-0000-4000-8000-00000000a001";
export const MAKER = {
  /** Contracts per unit of log-odds: how far its price moves per contract it is filled on. */
  depth: 6_000,
  levels: 5,
  minLevel: 10,
  /** Created once for the house; never counted anywhere. */
  bankrollCents: 10_000_000_000,
} as const;
