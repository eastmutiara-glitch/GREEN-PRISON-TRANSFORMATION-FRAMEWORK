ALTER TABLE "insights" ADD COLUMN "lang" text;--> statement-breakpoint
CREATE INDEX "ai_requests_created_idx" ON "ai_requests" USING btree ("created_at");--> statement-breakpoint
ALTER TABLE "insights" ADD CONSTRAINT "insights_lang_valid" CHECK ("insights"."lang" IS NULL OR "insights"."lang" IN ('en', 'ms'));