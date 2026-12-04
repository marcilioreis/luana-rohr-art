CREATE TABLE "home_settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"hero_title" text,
	"hero_subtitle" text,
	"hero_ctas" jsonb,
	"hero_product_id" integer,
	"hero_image_id" integer,
	"highlight_product_ids" jsonb,
	"updated_at" timestamp DEFAULT now(),
	"updated_by" text
);
--> statement-breakpoint
ALTER TABLE "home_settings" ADD CONSTRAINT "home_settings_hero_product_id_products_id_fk" FOREIGN KEY ("hero_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_settings" ADD CONSTRAINT "home_settings_hero_image_id_product_images_id_fk" FOREIGN KEY ("hero_image_id") REFERENCES "public"."product_images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "home_settings" ADD CONSTRAINT "home_settings_updated_by_user_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- Registro singleton da vitrine (id = 1). Campos nulos → a Home usa os defaults.
INSERT INTO "home_settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;