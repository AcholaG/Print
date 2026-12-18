ALTER TABLE "orders" ADD COLUMN "delivery_option" jsonb;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delivery_fee_minor" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "seller_settings" ADD COLUMN "delivery_options" jsonb DEFAULT '[]'::jsonb NOT NULL;