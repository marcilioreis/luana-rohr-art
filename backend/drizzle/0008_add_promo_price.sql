ALTER TABLE "product_variants" ADD COLUMN "promo_price" double precision;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "promo_price" double precision;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "original_unit_price" double precision;