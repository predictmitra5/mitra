"use client";
import { useState } from "react";

/** A member's referral link with a copy button (DECISIONS.md 2026-12-01). */
export function ReferralCard({
  link,
  invited,
  paidThisMonth,
  referrerDollars,
  refereeDollars,
  perMonth,
}: {
  link: string;
  invited: number;
  paidThisMonth: number;
  referrerDollars: number;
  refereeDollars: number;
  perMonth: number;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <section className="points referral" aria-labelledby="referral-title">
      <h2 id="referral-title">Invite friends</h2>
      <p className="muted account-small">
        When a friend joins with your link and trades in two markets, you get ${referrerDollars.toLocaleString("en-US")} and they get $
        {refereeDollars.toLocaleString("en-US")} in play money. Up to {perMonth} paid invites a month.
      </p>
      <div className="referral-link">
        <input readOnly value={link} aria-label="Your referral link" onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          className="btn"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <dl className="points-facts">
        <div>
          <dt>Friends joined</dt>
          <dd>{invited}</dd>
        </div>
        <div>
          <dt>Paid this month</dt>
          <dd>
            {paidThisMonth} of {perMonth}
          </dd>
        </div>
      </dl>
    </section>
  );
}
