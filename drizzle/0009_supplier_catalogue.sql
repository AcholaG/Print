CREATE TYPE "public"."tender_audience" AS ENUM('printer', 'supplier');--> statement-breakpoint
ALTER TABLE "bids" ADD COLUMN "regular_amount_minor" bigint;--> statement-breakpoint
ALTER TABLE "opportunities" ADD COLUMN "tender_audience" "tender_audience" DEFAULT 'printer' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "offer" jsonb;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "photo_key" text;--> statement-breakpoint
ALTER TABLE "bids" ADD CONSTRAINT "bids_promotion_below_regular" CHECK ("bids"."regular_amount_minor" is null or ("bids"."amount_minor" > 0 and "bids"."regular_amount_minor" > "bids"."amount_minor"));