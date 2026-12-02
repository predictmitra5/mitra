import type { Metadata } from "next";
import Link from "next/link";
import { InfoPage } from "@/app/components/info-page";
import { usd, usdShort } from "@/modules/exchange/format";
import { PLAY } from "@/modules/play/config";

export const metadata: Metadata = {
  title: "Monthly prize rules",
  description: "How Mitra's play money, referrals and the monthly top-trader prize work.",
};

const n = new Intl.NumberFormat("en-US");

/**
 * Plain-language rules for play money and the monthly prize (DECISIONS.md
 * 2026-12-01). A draft until counsel reviews it; the page says so.
 */
export default function PrizeRules() {
  const c = PLAY.contest,
    r = PLAY.referral;
  const rules: [string, string][] = [
    ["Play money", `Every member starts with ${usd(PLAY.startingCents)} in play money. It has no cash value and can’t be bought, sold, transferred or withdrawn. No purchase is ever needed to take part.`],
    ["How trading works", `Markets trade on an order book, the way Kalshi’s do: you place a limit order on Yes or No at 1–99¢ and it matches the best price, then the earliest order. A winning contract pays $1 of play money. You can have at most ${usd(PLAY.perMarketLimitCents)} at risk in any one market.`],
    ["The Mitra market maker", "Mitra runs a market maker on every real market so there is always a price: it keeps bids on both Yes and No a cent or two apart and moves its prices as it gets filled. It is Mitra’s own account, not a person, and never appears in the standings. Your own orders can beat its prices."],
    ["Referrals", `Share your link from your account page. When someone who joins with it makes ${r.ordersToQualify} filled orders in at least ${r.marketsToQualify} markets, you get ${usd(r.referrerCents)} and they get ${usd(r.refereeCents)} in play money, up to ${r.paidPerMonth} paid referrals a month.`],
    ["The monthly prize", `When it is on, ${usd(c.prizeDollars * 100)} goes to the member with the highest play-money profit for the calendar month (New York time): account value at the end of the month minus value at the start, minus bonuses received that month. Positions are valued at the market maker’s average price over the month’s last 24 hours; settled markets at their payout.`],
    ["When the prize is on", `The prize runs in a month only if the month before had at least ${n.format(c.unlockTraders)} active traders (${c.activeOrders}+ filled orders each) and ${usdShort(c.unlockVolumeCents)} in play volume. The leaderboard shows the progress.`],
    ["Who can win", `Members 18 or older in good standing who made at least ${c.minOrders} filled orders across ${c.minMarkets} or more markets that month. Mitra owners, and anyone barred from a market because they can influence it, can’t win. One account per person.`],
    ["Fair play", "Mitra reviews the top trader’s activity before paying. Using several accounts, trading with yourself through friends’ accounts, or arranging trades to move money between accounts disqualifies the account. Ties go to the member who traded more markets, then the older account."],
    ["Payment", "Mitra contacts the winner to confirm their identity and how to pay. If the winner can’t be reached or verified within 14 days, the next qualifying member wins. Winners are responsible for any taxes."],
  ];
  return (
    <InfoPage eyebrow="PLAY MONEY" title="Monthly prize rules" intro="Draft: these rules are being reviewed and may change before the first prize month.">
      <section className="faq-list" aria-label="Rules">
        {rules.map(([title, body], i) => (
          <details key={title} open={i < 3}>
            <summary>
              {title}
              <span aria-hidden="true">+</span>
            </summary>
            <p>{body}</p>
          </details>
        ))}
      </section>
      <p className="muted">
        See this month’s standings on the <Link href="/leaderboard">leaderboard</Link>.
      </p>
    </InfoPage>
  );
}
