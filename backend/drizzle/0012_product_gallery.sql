CREATE TABLE "product_gallery_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"product_id" integer NOT NULL,
	"type" varchar(20) DEFAULT 'image' NOT NULL,
	"url" text NOT NULL,
	"key" varchar(255),
	"caption" varchar(300),
	"alt" varchar(200),
	"order" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "gallery_title" varchar(120);--> statement-breakpoint
ALTER TABLE "product_gallery_items" ADD CONSTRAINT "product_gallery_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_gallery_items_product_idx" ON "product_gallery_items" USING btree ("product_id");