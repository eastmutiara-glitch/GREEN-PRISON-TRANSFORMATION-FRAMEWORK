CREATE TABLE "ai_requests" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_date" date NOT NULL,
	"vegetable_prep_kg" numeric(10, 1) NOT NULL,
	"fish_prep_kg" numeric(10, 1) NOT NULL,
	"rice_kg" numeric(10, 1) NOT NULL,
	"leftover_veg_kg" numeric(10, 1) NOT NULL,
	"composted_kg" numeric(10, 1) NOT NULL,
	"other_food_recovery_kg" numeric(10, 1) NOT NULL,
	"recyclables_kg" numeric(10, 1),
	"avoided_expenditure_sen" integer,
	"intervention_cost_sen" integer,
	"newly_trained_inmates" integer,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_by" text,
	"updated_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "daily_records_record_date_unique" UNIQUE("record_date"),
	CONSTRAINT "daily_records_quantities_non_negative" CHECK ("daily_records"."vegetable_prep_kg" >= 0 AND "daily_records"."fish_prep_kg" >= 0 AND "daily_records"."rice_kg" >= 0 AND "daily_records"."leftover_veg_kg" >= 0 AND "daily_records"."composted_kg" >= 0 AND "daily_records"."other_food_recovery_kg" >= 0 AND ("daily_records"."recyclables_kg" IS NULL OR "daily_records"."recyclables_kg" >= 0)),
	CONSTRAINT "daily_records_money_non_negative" CHECK (("daily_records"."avoided_expenditure_sen" IS NULL OR "daily_records"."avoided_expenditure_sen" >= 0) AND ("daily_records"."intervention_cost_sen" IS NULL OR "daily_records"."intervention_cost_sen" >= 0)),
	CONSTRAINT "daily_records_trained_non_negative" CHECK ("daily_records"."newly_trained_inmates" IS NULL OR "daily_records"."newly_trained_inmates" >= 0),
	CONSTRAINT "daily_records_recovery_within_waste" CHECK ("daily_records"."composted_kg" + "daily_records"."other_food_recovery_kg" <= "daily_records"."vegetable_prep_kg" + "daily_records"."fish_prep_kg" + "daily_records"."rice_kg" + "daily_records"."leftover_veg_kg")
);
--> statement-breakpoint
CREATE TABLE "insights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" text NOT NULL,
	"question" text,
	"findings" jsonb NOT NULL,
	"recommendations" jsonb NOT NULL,
	"limitations" jsonb NOT NULL,
	"data_fingerprint" text NOT NULL,
	"period_from" date,
	"period_to" date,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "insights_source_valid" CHECK ("insights"."source" IN ('live-ai', 'rule-based-example')),
	CONSTRAINT "insights_question_valid" CHECK ("insights"."question" IS NULL OR "insights"."question" IN ('top-category', 'vs-baseline', 'priorities')),
	CONSTRAINT "insights_text_arrays" CHECK (jsonb_typeof("insights"."findings") = 'array' AND jsonb_typeof("insights"."recommendations") = 'array' AND jsonb_typeof("insights"."limitations") = 'array')
);
--> statement-breakpoint
CREATE INDEX "ai_requests_user_created_idx" ON "ai_requests" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "insights_created_at_idx" ON "insights" USING btree ("created_at");