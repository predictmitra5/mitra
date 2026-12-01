import { MAKER } from "./config";

/*
 * The Mitra market maker's quotes (DECISIONS.md 2026-12-01), the way Kalshi's
 * designated liquidity providers work: resting Yes and No bids on both sides,
 * best bid and offer at most 2¢ apart, five levels deep. Its price is a logistic
 * curve over what it has been filled on, so every fill moves it, as an
 * inventory-aware market maker re-prices, and it cannot be farmed at a fixed price.
 */

export type Quote = { outcome: "yes" | "no"; price: number; quantity: number };

const logit = (p: number) => Math.log(p / (1 - p));

/** Its Yes price (0–1). `net` is No contracts it holds minus Yes contracts it holds. */
export function fairYes(net: number, depth: number = MAKER.depth) {
  return 1 / (1 + Math.exp(-net / depth));
}

/** Contracts that move its price across the cent band around `price`. */
export function levelSize(price: number, depth: number = MAKER.depth) {
  const size = depth * (logit((price + 0.5) / 100) - logit((price - 0.5) / 100));
  return Math.max(MAKER.minLevel, Math.round(size));
}

/** Resting bids: Yes bids below its price, and No bids that offer Yes above it. */
export function makerQuotes(net: number, depth: number = MAKER.depth, levels: number = MAKER.levels): Quote[] {
  const fair = fairYes(net, depth) * 100;
  const bestBid = Math.ceil(fair) - 1, bestAsk = Math.floor(fair) + 1;
  const out: Quote[] = [];
  for (let k = 0; k < levels; k++) {
    const bid = bestBid - k, ask = bestAsk + k;
    if (bid >= 1) out.push({ outcome: "yes", price: bid, quantity: levelSize(bid, depth) });
    if (ask <= 99) out.push({ outcome: "no", price: 100 - ask, quantity: levelSize(ask, depth) });
  }
  return out;
}

/** Its price in whole cents, for valuing positions and the chart. */
export function fairCents(net: number, depth: number = MAKER.depth) {
  return Math.min(99, Math.max(1, Math.round(fairYes(net, depth) * 100)));
}
