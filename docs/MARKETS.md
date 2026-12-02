# Markets

> **Play money since 2026-12-01 (DECISIONS.md 2026-12-01; built on branch `play-money`, not live).** Members trade real (non-demo) markets with play dollars on the exchange's Kalshi-style order book: $10,000 to start, at most $1,000 at risk per market, the Mitra market maker (`src/modules/play/maker.ts`) keeping Yes and No bids five levels deep and at most 2¢ apart on every real open market and re-pricing along a logistic curve (6,000 contracts per unit of log-odds) after each fill. Referrals pay $1,000 and $500 once the new member has 3 filled orders in 2 markets (10 paid a month). The $500 monthly prize goes to the top profit this month when the month before reached 300 active traders and $1.5M play volume. Numbers live in `src/modules/play/config.ts`; the USD exchange stays closed.

> Historical rules below are superseded by [EXCHANGE_STATUS.md](EXCHANGE_STATUS.md). Active execution is closed; no AMM, coins or signup grants remain. The current core uses limit orders, $1-backed pairs and independent executable offers. Do not rebuild retired rules from this history.

Status (event markets since 2026-10-08; latest currency and campus changes 2026-10-12): campus event markets, transactional buy/sell execution, rulings, payouts/refunds and account withdrawal are built. Gold Trade Coins are nonredeemable trading collateral; new accounts start at zero. Silver Coins and cosmetic badge offers are separate from trading. Checkout is disabled until a payment provider is connected. Owner-configured QR campaigns may award Gold after server-side location validation; claimant coordinates are not persisted. Signed-out visitors may switch between OSU and UIUC to browse, but cannot trade. Deployed background scheduling and payment processing remain unimplemented.

## Confirmed direction - 2026-09-15

### Who creates and approves

In response to who initially creates/approves markets, the user answered: "at first me, but id be training you and youd have to copy my decison making abilties eventually".

Later the same day the user added: "imo my idea was to get the person to create the goal about themself. maybe we can do a hybrid, they input thier info and it generates goals but also allows them to make their own goals". They then chose both fill-in templates and AI-written suggestions.

Resulting flow: a subject creates a goal about themselves from a template, an AI suggestion based on what they enter, or their own wording. The owner approves each market before it is published and sets its opening price. The subject's own creation is the consent for that market. Proposals by other people about someone are not approved.

Owner approval standard: a goal must not be achievable simply by deciding to. The user: "its not like an on or off swithc where u can jsut achieve the goal with the desicicon in ur mind. this was the way to prevente insider trading".

Proposed learning workflow: preserve the information available for each case, the owner's ruling and concise reason, and any later correction; develop a versioned rule/example collection; compare AI recommendations with owner decisions on cases excluded from its examples. The initial owner authority remains while this is evaluated. Scope and performance requirements for later independent decisions require the owner's direction.

No AI reviewer, model training, decision dataset or automatic approval exists yet. AI goal suggestions help subjects draft goals; they do not approve markets.

### Who may trade

- Kalshi-style ban: a subject cannot trade markets about their own goals, and neither can other people who decide the outcome, such as a club's admission decision-makers. Implemented for buys and sells, since Kalshi prohibits entering any trade.
- Provisional, pending research the user requested: others may trade using what they know, subject to a per-person maximum per market. The owner may cancel trades of anyone found colluding with a subject. Cancellation accounting is not decided.
- Known gap: failing a goal is almost always a choice, so a subject can still collude with a friend holding NO.

How the app identifies people who decide an outcome (declared by the subject, set by the owner, reported by others) is not decided.

### Mechanism

After reviewing launch precedent (Kalshi's market-maker members, Polymarket's AMM-to-order-book transition, Manifold's play-money AMM; RESEARCH.md section 7), the user selected an app-run market-maker bot. Every trade executes immediately against it. Prices appear as cents per YES/NO share paying 1 point on the winning side. Limit orders may be added later.

Implementation: binary LMSR. Worst-case play-money subsidy is b ln 2 for a market opened at 50%, and -b ln(opening price of the winning side) otherwise (RESEARCH.md section 1). Manifold's CPMM was the main alternative.

## Economy

Decided 2026-09-15 and explicitly "subject to change". Values live in `src/modules/market/economy.ts`.

- Starting Gold balance: zero; signup no longer creates a grant. The legacy refill engine remains for historical/test compatibility but is not reachable as a product action.
- Gold awards: an eligible QR campaign claim may award the configured amount after server-side campus and radius checks. Campaigns have time windows, one claim per account, and an optional campaign-wide cap. No purchase or redemption flow is active.
- Silver Coins: a separate balance and ledger, never trade collateral. Badge offers disclose the badge, Silver amount, proposed equal Gold bonus, price, and intended uses before payment. The 100–1,000 Silver offer schedule is disabled and does not currently issue currency.
- Per-market maximum: 100 Gold per person, counting the cost basis of shares currently held on both sides. Selling releases cost basis at average cost and frees allowance.
- Selling: allowed back to the market maker while trading is open.
- Liquidity parameter b: 150 for new markets, so a 100-point bet moves a 50% market to 74%. The user asked for Kalshi's behavior and accepted this option; Kalshi's order book has no equivalent parameter.
- Opening price: the owner sets each market's opening probability when approving it.
- Unit: a winning share is worth 1 Gold Trade Coin, displayed Kalshi-style as 100¢, so a price of 62¢ means 0.62 Gold per share.

Still open: fees (none proposed), minimum trade size, rounding presentation, and any future prize/cash concept. Do not equate an available quote with reliable crowd consensus, and do not represent a future prize or cash concept as available now.

## User-provided goals and contract questions

The initial community is friends and students in the OSU and UIUC editions. The user explicitly wants a broad range of goals. Templates for GPA, club, internship and gym goals were decided on 2026-09-16, and a Running template on 2026-09-24. Launch and music goals have no template yet and use the subject's own wording; the owner plans a music template later. Each template also sets the goal's tab on the feed (Grades, Clubs, Internships, Gym, Running); goals in the subject's own words appear under Anything.

| Goal type | Template wording | What counts as YES | Proof the owner reviews |
| --- | --- | --- | --- |
| GPA | Will [name] earn at least [GPA] for [semester]? | That semester's GPA once final grades post on the official record. The deadline is the grade-posting date | The official grade report |
| Club admission | Will [name] be offered admission to [club] by [date]? | Receiving the club's admission offer before the deadline, whether or not they join | The admission message |
| Internship | Will [name] receive a written internship offer from [company] by [date]? | A written offer dated before the deadline, even if declined | The offer email or letter |
| Gym | Will [name] [achievement] by [date]? | One uncut video of the achievement, posted publicly before the deadline | A public Instagram, TikTok or YouTube link; the app stores no video |
| Running | Will [name] run [a 5K / a 10K / a half marathon / a marathon / an N-mile race] [in under a target time] by [date]? | Finishing a race of that distance on or before the deadline, under the target time if one is set. Chip time counts when the results list it, otherwise the official finish time. A run logged only in an app or on a watch does not count | A link to the race's official published results page |
| Launch | No template yet | Not decided: what exists, who can access it, what qualifies as launched | Judged from the subject's own wording at approval |

Private student records or offer letters must not become public by default. Market pages are public and may be indexed by search engines, so define exactly what the reviewer needs and what a public outcome explanation reveals. Missing proof by the evidence deadline resolves NO; see Lifecycle below.

## Kalshi baseline

The user said: "Use kalshis rules for trading. id assume the peole being betted on have to be 18".

Adopted: binary YES/NO contracts shown in cents, and Kalshi's ban on trading by anyone who influences the outcome, applied to buys and sells. All participants explicitly confirm they are 18 or older at profile setup (decided 2026-09-16); a university email does not establish age.

Not adopted: order-book matching (replaced by a market-maker bot) and a strict ban on trading with non-public knowledge (provisionally replaced by per-market limits). Play money only: no deposits, withdrawals, cash value or claim of regulatory compliance.

## Requirements from the brief

Source: sections 5, 6, 9, 10, 18 and 20, pages 5-6, 8 and 13-14.

- A binary YES contract pays one play-money unit if YES occurs and zero otherwise; NO is the complement.
- Persist ledger-style transactions and price history; do not rely only on mutable balances.
- Resolution must be deterministic and reproducible.
- Log market activity separately from recommendation exposure.
- Every market requires exact wording, close/resolution dates, YES/NO criteria, authoritative source hierarchy, fallback, dispute process, cancellation conditions and ambiguity procedure.
- False information does not automatically void a market.
- Routine approval, pause, resolution and review must have an admin interface.

## Lifecycle

Decided 2026-09-15. States: draft (subject created, awaiting the owner), rejected, open (approved and trading, at the owner's opening price), closed (no trading), ruled (owner has judged, 24-hour contest running), settled (paid out, final), cancelled (refunded).

- Trading closes automatically at the goal's deadline, and the owner may close a market early once the outcome is already public. Default close instant: 23:59 America/New_York on the deadline date, matching the refill month boundary. Assistant default, not separately confirmed.
- The subject has 7 days after the deadline to supply proof; the owner then rules.
- No proof by that deadline resolves NO. YES requires evidence, and the subject both wrote the goal and holds the proof. Known cost: a private person who truly succeeded loses, and NO holders gain from that silence. Revisit if it happens in the pilot.
- After the owner rules, anyone may contest for 24 hours and the owner may change the ruling. Payout follows and is final; points are never clawed back after settlement.
- Decided 2026-09-18: a changed ruling starts a fresh full 24-hour window. Ruling explanations are public; objections are visible only to their author and the owner. Objections themselves do not extend the cutoff.
- Wording is frozen once trading opens. A broken market is cancelled and republished, never edited.
- If a subject deletes their account or withdraws, their open markets cancel immediately.
- Cancellation refunds each trader the cost basis of the shares they still hold; the market maker absorbs the difference. Cancellation is never silently treated as NO or as a 50% payout.

Still open: whether V1 is binary only (the PDF's race example needs separate rules); what counts as the event happening for each goal type (see the goal table above); evidence that surfaces after settlement; and whether any goal type needs a minimum or maximum duration.

## Engineering acceptance criteria after decisions

- Trades and settlement are atomic and safe under concurrent requests and retries.
- Replaying recorded ledger entries reproduces balances and the agreed position accounting.
- A retried trade or resolution cannot duplicate debits or payouts.
- Closed/paused/ineligible market behavior matches approved rules.
- The server rejects trades by a market's subject and recorded outcome decision-makers.
- The server enforces the per-market maximum under concurrent trades.
- Resolved prices and payouts can be explained using versioned terms, evidence, actors and timestamps.
- Quote validity, rounding and numeric precision are explicit and tested.

These criteria do not prescribe a database schema or specific concurrency technique.

## Implementation status (updated 2026-09-23)

Implemented and unit-tested pure logic in `src/modules/market`:

- `lmsr.ts`: price, cost function, buy cost, shares for a given spend, sell proceeds, opening state at a chosen probability, and the subsidy bound.
- `quote.ts`, `units.ts`: integer quotes in micro-points and micro-shares (1 point = 1,000,000 micro-points; a winning micro-share pays one micro-point). Rounding favours the market maker: shares round down, costs round up without exceeding the spend, sale proceeds round down.
- `position.ts`: holdings with average-cost basis per side, the amount currently in a market, and the remaining per-market allowance. Kept basis rounds up after a partial sale so rounding never frees extra allowance.
- `eligibility.ts`: the Kalshi-style ban on the subject and outcome decision-makers.
- `refill.ts`: historical refill eligibility logic retained for audit and regression reference; it has no UI or server-action entry point.
- `trade.ts`: `planBuy` and `planSell` apply the ban, the per-market limit, balance and share checks, and return the quote with the resulting position and balance.
- `economy.ts`: the owner's settings (1,000 start, 100-point limit, b = 150); legacy refill fields remain only for the unreachable historical engine.

Historical refill persistence validation remains in `src/modules/account` and its tests, but `/account` no longer reads or exposes it and the refill server action was deleted on 2026-10-05. A real signed-in walkthrough has still not been done; email delivery remains an external provider setup item.

`/positions` (`src/modules/account/positions.ts`) lists only the signed-in active adult's own nonzero holdings in approved open, closed or ruled markets. The owner gets no view of anyone else's. Holdings are listed soonest deadline first, in pages of 20, with shares and held cost at the engine's six-decimal precision. Since 2026-09-24 each row shows the person's photo, the side, shares and average price paid, and the holding's value at the current public price with the gain or loss since bought (`valueHolding`): a YES share is valued at the YES price, a NO share at one minus it. That value is not what selling would return, which is lower for a large holding because a sale moves the price, and the page says so. The account page shows the first page and the total value and gain across all holdings. Nothing ranks anybody. Status labels distinguish trading open, trading closed, an open objection window and a pending payout. Sold, settled and refunded holdings leave the list, and an empty list links to the public feed. The count and rows are read in one repeatable-read snapshot, after due closes and payouts are processed.

Tests (35) cover cost-function consistency, the identity that n YES plus n NO shares cost n points, spend/cost inversion, round trips that cannot make money, the subsidy bound, average-cost basis including values beyond 2^53, Eastern-time month boundaries, and every rejection path.

`service.ts` and `actions.ts` now wrap that logic in database transactions and freshly verified OSU authorization. They enforce active adult-confirmed accounts, approval/open status, the trading deadline, subject and recorded-decider exclusions, available cash/shares and the held-cost limit. Trade, ledger, wallet, position, market state and price point commit or roll back together. Migration 0004 preserves the original request amount for exact retries. Four hosted concurrency scenarios exercise repeated confirmations, competing traders, a shared wallet across markets and a deadline reached while a request waits on a database lock.

`/markets/[id]` displays public approved terms, prices, subject display name/handle and deadlines. The account's approved-goal entries link to it. Eligible traders see their holdings and can preview a buy in points or a sale in shares, then explicitly confirm it. The server recomputes every quote. If the market's share state changed, confirmation fails and requires a new preview; the app never silently changes the price. Retries retain the same request id after an interrupted response. The existing six-decimal engine precision is shown for totals and holdings; marginal prices and average per-share prices are displayed to two decimal places in cents. A zero-proceeds micro-sale is explicitly identified before confirmation. No fee or new product minimum was introduced. Since 2026-09-24 the trade panel first shows an estimate (`estimate.ts`): in a binary LMSR a trade's cost depends only on the current price and the liquidity, so the panel prices the shares, average price and "To win" (the payout if that side wins) exactly, price impact included, from the public price and b, without the private share counts. Quick amounts add 10 or 25 points; Max is the smaller of available cash and what is left of the 100-point limit, or the shares held when selling. The server's preview is still the figure a trader confirms.

`lifecycle.ts`, `lifecycle-actions.ts` and `/review/markets` now implement deadline closure, owner early close after confirmation that the outcome is public, first rulings after the seven-day proof period, ruling changes, private objections, final settlement and owner cancellation/refunds. Commands carry retry keys and the version the owner reviewed. A changed ruling increments the version and starts another full 24 hours; stale forms and late objections fail. At the cutoff, changes and cancellation are refused even if payout processing has not yet run. Objections do not suspend finalization on their own. A missing-proof ruling must be explicitly recorded as NO by the owner; no upload-absence inference is made.

Settlement pays one micro-point per winning micro-share and records zero payouts for losing positions. Cancellation returns the sum of held cost basis on both sides, including the effect of earlier partial sales. Each operation locks the market and participant wallets, appends ledger/audit records, clears active positions and sets the terminal status in one transaction. Retry or racing calls cannot credit twice. Historical market-maker shares are kept as the last trading state; settled pages separately show the final outcome, and cancellation pages show refunds rather than an outcome payout.

Due transitions run on access to market, account, positions and owner-management pages, with bounded batches for account, positions and owner reads. No deployed periodic runner exists yet, so unattended markets may retain their old stored status and unprocessed payouts until accessed. Trading and objection deadline checks still apply at their exact cutoff. Account withdrawal marks the profile inactive, cancels draft/open/closed goals, refunds every held-cost position, removes private evidence and profile-photo objects, leaves evidence tombstones, anonymizes the profile and deletes the Auth identity; ruled and settled accounting remains final. Selective collusion-trade reversal and outcome-decider assignment remain unfinished. Since 2026-09-24 a ban cancels the banned person's open goals, and closed goals not yet ruled, through the owner's own cancel command, so traders are refunded at held cost exactly as in any cancellation; ruled goals finish normally, and their bets on others' goals settle normally. The public feed and proof submission are built separately; see ALGORITHM.md and VERIFICATION.md. Every page, signed-in ones included, has been checked in a browser at desktop and 375px against fictional data (`scripts/preview-signed-in.mjs` for signed-in pages); no real account has walked the flow end to end.

Price-impact simulation used to choose b, with markets opening at 50% (1,000 starting points, 100-point maximum):

| b | 10-point bet | 25-point bet | 100-point bet | 100-point bets to reach 90% | Maximum market-maker loss (points) |
| --- | --- | --- | --- | --- | --- |
| 50 | 59% | 70% | 93% | 1 | 35 |
| 100 | 55% | 61% | 82% | 2 | 69 |
| 150 | 53% | 58% | 74% | 3 | 104 |
| 200 | 52% | 56% | 70% | 4 | 139 |
| 300 | 52% | 54% | 64% | 5 | 208 |
| 500 | 51% | 52% | 59% | 9 | 347 |

## Event markets (2026-10-08)

Decided by the owner's pivot brief and answers (DECISIONS.md, 2026-10-08). Goal markets about people ended; everything above about goals, templates and proof describes them.

- **What a market is:** a yes-or-no question about something countable at a venue during a window: a bar's drink count on a Friday night, a donut shop's overnight sales, a screening's paid admissions. Each names its venue and event, campus, category, the window and its time zone, the trading cutoff, when results are due, exact Yes and No conditions, full rules, and a resolution source.
- **Who makes them:** any member can suggest one (question, category, venue, when, how it could be checked). The owner publishes it, writing the exact terms and setting the opening odds, or turns it down with a reason. Nothing a student suggests is published by itself. The owner can also publish from scratch.
- **Trading:** unchanged: the market maker (b = 150), the 1,000-point grant, the 100-point held-cost limit per market, selling while open. Recorded outcome deciders cannot trade. Event markets have no subject, so nobody is barred as one. Rules ask people not to buy at the venue to move a market and not to trade a venue where they work; nothing enforces that automatically.
- **Cutoff:** usually when the window starts (the owner can set any time up to the window's end). Trading stops at the cutoff even without a page visit.
- **Settlement:** after the window ends the owner checks the named source and rules, with a public explanation and a 24-hour objection window before payout. If the source has not reported by the published results deadline (usually three days after the window), the owner voids the market and participants receive their held-cost refunds. Missing data is not a Yes or No outcome. A broken market (for example an event that never happens) is handled the same way.
- **Sources:** each says whether it is connected or a placeholder. Every source today is a placeholder: no venue shares data with Mitra yet. A market that cannot be resolved from its named source by the stated deadline is voided/refunded; do not infer an outcome from silence.
- **Short titles (2026-10-09):** the owner can give a market a short title for its card (10 to 70 characters, optional). It is display only; the full question, rules and conditions are what trade, and the market page shows the full question.
- **Samples:** three hypothetical Ohio State markets (Midway on High drinks, Buckeye Donuts donuts, and since 2026-10-09 Brutus visiting Smith-Steeb Hall in place of a Gateway Film Center screening), labelled Sample everywhere, with demonstration price history before they open. They are live and tradeable with real points and are voided with refunds when real markets replace them (the owner's answers of 2026-10-08). Fixtures: `src/modules/events/samples.ts`.
- **Campuses:** venues and markets carry a campus; the feed shows the viewer's campus, and visitors see Ohio State.
- **The goal market that was live** (Jane Street) was voided on 2026-10-08 with both holders refunded at held cost, and the three samples were published, by `scripts/event-pivot-go-live.mjs`, recorded under both owner accounts.

## Startup markets (2026-10-19)

Decided in DECISIONS.md, 2026-10-19, and rebuilt the same day on top of the 2026-10-12 and 10-13 decisions (Trade Coins, 50/50 openings, missing data voids, the owner trading block); live since 2026-10-20.

- **What a market is.** A Yes/No question about one startup's measurable milestone (adoption, accelerator, competition, award, launch, ranking, performance, other; financial milestones such as revenue or a round are demonstration only, pending legal review before any real money). Each names exact Yes and No conditions, a source, a close date (end of that day, Eastern) and a results deadline. Every market opens at 50/50 (2026-10-13); the owner's form has no opening chance, and the server ignores one if sent.
- **Who makes them.** Only the owner, at `/review`: a draft can be edited until it opens; once open its wording is frozen. A founder can suggest one from `/create`; the owner writes it or turns it down with a reason. Founders never manage, pause or resolve markets.
- **Who may trade.** Any active adult member, except the startup's linked founders and the member who registered it (`insidersFor` in `src/modules/market/service.ts`), on buys and sells alike. The owner accounts cannot trade any market, because they settle them all (2026-10-07).
- **Trading.** Unchanged engine (binary LMSR, b = 150, integer micro Trade Coins rounding in the market maker's favour, 100-Trade-Coin held-cost limit, selling while open). New: buying an exact number of contracts (each pays 1 Trade Coin if right), with the cost, payout and profit shown before the confirmation; the owner can pause a market with a reason, which refuses trades until resumed.
- **Resolution.** The owner resolves from the named source after the close, through the existing ruling, 24-hour objection window and payout. Missing source data is not a No: if nothing can be verified by the results deadline the market is voided with refunds (2026-10-12). Facts on profiles carry a verification level: unverified, founder-reported, independently verified or disputed; the owner reviews claims and the level shows beside the fact.
- **Economy (2026-10-12).** Trades use Trade Coins: new accounts start with zero and get them from campus QR campaigns, or later as the bonus on a paid Coin bundle (the shop's checkout is off). Coins are a separate balance for the shop. Neither has cash value.
- **Demo.** 20 fictional startups and 35 markets, each opening at 50/50, whose prices come from about 1,130 simulated trades by fictional demo traders (funded with a simulated balance) through the same engine, so charts, volume and trader counts agree; all labelled Demo and stored in the database (`src/modules/startups/demo`). The live event samples are voided with refunds at go-live. Since 2026-11-15 (DECISIONS.md, "Prices on the Yes and No buttons; simulated trading on demo markets") the price history, last trade, offers, book, volume, traders and day's change a demo market shows are simulated when the page is shown (`src/modules/startups/demo/simulated.ts`): deterministic from the market's id and the moment, never stored, never touching the exchange, and no order can be placed on a demo market. Buttons read "Yes 48¢" / "No 53¢", or "Yes" / "No" alone when a real book has no offer.
