CREATE TABLE "play_accounts" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"available" bigint DEFAULT 0 NOT NULL,
	"reserved" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "play_accounts_nonnegative" CHECK ("play_accounts"."available" >= 0 AND "play_accounts"."reserved" >= 0)
);
--> statement-breakpoint
CREATE TABLE "play_contract_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"market_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"delta" integer NOT NULL,
	"order_id" uuid,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_fills" (
	"id" text PRIMARY KEY NOT NULL,
	"market_id" uuid NOT NULL,
	"maker_order_id" uuid NOT NULL,
	"taker_order_id" uuid NOT NULL,
	"maker_user_id" uuid NOT NULL,
	"taker_user_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"price" integer NOT NULL,
	"quantity" integer NOT NULL,
	"kind" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_holdings" (
	"user_id" uuid NOT NULL,
	"market_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"available" integer DEFAULT 0 NOT NULL,
	"reserved" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "play_holdings_user_id_market_id_outcome_pk" PRIMARY KEY("user_id","market_id","outcome")
);
--> statement-breakpoint
CREATE TABLE "play_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"available_delta" bigint NOT NULL,
	"reserved_delta" bigint NOT NULL,
	"market_id" uuid,
	"ref" text NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_markets" (
	"market_id" uuid PRIMARY KEY NOT NULL,
	"escrow" bigint DEFAULT 0 NOT NULL,
	"sequence" bigint DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"outcome" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_month_values" (
	"user_id" uuid NOT NULL,
	"month" text NOT NULL,
	"value_cents" bigint NOT NULL,
	CONSTRAINT "play_month_values_user_id_month_pk" PRIMARY KEY("user_id","month")
);
--> statement-breakpoint
CREATE TABLE "play_months" (
	"month" text PRIMARY KEY NOT NULL,
	"active_traders" integer NOT NULL,
	"volume_cents" bigint NOT NULL,
	"prize_on" boolean NOT NULL,
	"winner_user_id" uuid,
	"results" jsonb NOT NULL,
	"closed_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"market_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"direction" text NOT NULL,
	"price" integer NOT NULL,
	"quantity" integer NOT NULL,
	"remaining" integer NOT NULL,
	"sequence" bigint NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_price_points" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"market_id" uuid NOT NULL,
	"yes_cents" integer NOT NULL,
	"at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_referrals" (
	"referee_id" uuid PRIMARY KEY NOT NULL,
	"referrer_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"qualified_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"unpaid_reason" text
);
--> statement-breakpoint
ALTER TABLE "play_fills" ADD CONSTRAINT "play_fills_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_holdings" ADD CONSTRAINT "play_holdings_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_markets" ADD CONSTRAINT "play_markets_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_orders" ADD CONSTRAINT "play_orders_market_id_markets_id_fk" FOREIGN KEY ("market_id") REFERENCES "public"."markets"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "play_contract_changes_user_idx" ON "play_contract_changes" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "play_contract_changes_at_idx" ON "play_contract_changes" USING btree ("at");--> statement-breakpoint
CREATE INDEX "play_fills_market_idx" ON "play_fills" USING btree ("market_id","at");--> statement-breakpoint
CREATE INDEX "play_fills_at_idx" ON "play_fills" USING btree ("at");--> statement-breakpoint
CREATE INDEX "play_holdings_market_idx" ON "play_holdings" USING btree ("market_id");--> statement-breakpoint
CREATE INDEX "play_ledger_user_idx" ON "play_ledger" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "play_ledger_kind_idx" ON "play_ledger" USING btree ("kind","at");--> statement-breakpoint
CREATE INDEX "play_orders_market_idx" ON "play_orders" USING btree ("market_id","status");--> statement-breakpoint
CREATE INDEX "play_orders_user_idx" ON "play_orders" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "play_price_points_market_idx" ON "play_price_points" USING btree ("market_id","at");--> statement-breakpoint
CREATE INDEX "play_referrals_referrer_idx" ON "play_referrals" USING btree ("referrer_id","paid_at");--> statement-breakpoint
ALTER TABLE "play_accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_markets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_holdings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_fills" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_contract_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_price_points" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_referrals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_months" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "play_month_values" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN REVOKE ALL ON "play_accounts", "play_ledger", "play_markets", "play_orders", "play_holdings", "play_fills", "play_contract_changes", "play_price_points", "play_referrals", "play_months", "play_month_values" FROM anon; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN REVOKE ALL ON "play_accounts", "play_ledger", "play_markets", "play_orders", "play_holdings", "play_fills", "play_contract_changes", "play_price_points", "play_referrals", "play_months", "play_month_values" FROM authenticated; END IF;
END $$;
