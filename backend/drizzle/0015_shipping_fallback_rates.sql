CREATE TABLE "shipping_fallback_rates" (
	"id" serial PRIMARY KEY NOT NULL,
	"origin_cep" varchar(8) NOT NULL,
	"cep_start" integer NOT NULL,
	"cep_end" integer NOT NULL,
	"weight_min_g" integer NOT NULL,
	"weight_max_g" integer NOT NULL,
	"price" double precision NOT NULL,
	"delivery_min_days" integer,
	"delivery_max_days" integer,
	"service" varchar(40) NOT NULL
);
--> statement-breakpoint
CREATE INDEX "shipping_fallback_cep_idx" ON "shipping_fallback_rates" USING btree ("cep_start","cep_end");