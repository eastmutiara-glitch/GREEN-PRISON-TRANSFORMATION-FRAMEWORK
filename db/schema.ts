// Database schema (ARCHITECTURE.md section 15.3). Aggregated daily figures only:
// no inmate names, IDs or other personal data, and no columns for them.
// Change it here, then run `npm run db:generate` and review the SQL. Never `drizzle-kit push`.
import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

/** Kilograms, one decimal place, returned as a JS number. */
const kg = (name: string) => numeric(name, { precision: 10, scale: 1, mode: "number" });

export const dailyRecords = pgTable(
  "daily_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** One record per date (brief section 3, page 2). */
    recordDate: date("record_date", { mode: "string" }).notNull().unique(),
    vegetablePrepKg: kg("vegetable_prep_kg").notNull(),
    fishPrepKg: kg("fish_prep_kg").notNull(),
    riceKg: kg("rice_kg").notNull(),
    leftoverVegKg: kg("leftover_veg_kg").notNull(),
    compostedKg: kg("composted_kg").notNull(),
    otherFoodRecoveryKg: kg("other_food_recovery_kg").notNull(),
    /** Non-food recyclables; null = not recorded. */
    recyclablesKg: kg("recyclables_kg"),
    /** Money as whole sen (RM 1 = 100 sen), never floating point. null = not documented. */
    avoidedExpenditureSen: integer("avoided_expenditure_sen"),
    interventionCostSen: integer("intervention_cost_sen"),
    /** Aggregate count only. null = not recorded. */
    newlyTrainedInmates: integer("newly_trained_inmates"),
    isDemo: boolean("is_demo").notNull().default(false),
    /** Auth user id (sign-in provider chosen in ticket 15, D6). null for seeded demo rows. */
    createdBy: text("created_by"),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "daily_records_quantities_non_negative",
      sql`${t.vegetablePrepKg} >= 0 AND ${t.fishPrepKg} >= 0 AND ${t.riceKg} >= 0 AND ${t.leftoverVegKg} >= 0 AND ${t.compostedKg} >= 0 AND ${t.otherFoodRecoveryKg} >= 0 AND (${t.recyclablesKg} IS NULL OR ${t.recyclablesKg} >= 0)`,
    ),
    check(
      "daily_records_money_non_negative",
      sql`(${t.avoidedExpenditureSen} IS NULL OR ${t.avoidedExpenditureSen} >= 0) AND (${t.interventionCostSen} IS NULL OR ${t.interventionCostSen} >= 0)`,
    ),
    check(
      "daily_records_trained_non_negative",
      sql`${t.newlyTrainedInmates} IS NULL OR ${t.newlyTrainedInmates} >= 0`,
    ),
    check(
      "daily_records_recovery_within_waste",
      sql`${t.compostedKg} + ${t.otherFoodRecoveryKg} <= ${t.vegetablePrepKg} + ${t.fishPrepKg} + ${t.riceKg} + ${t.leftoverVegKg}`,
    ),
  ],
);

export const insights = pgTable(
  "insights",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source", { enum: ["live-ai", "rule-based-example"] }).notNull(),
    question: text("question", { enum: ["top-category", "vs-baseline", "priorities"] }),
    /** JSON arrays of plain-text strings. AI text is shown as plain text, never as HTML. */
    findings: jsonb("findings").$type<string[]>().notNull(),
    recommendations: jsonb("recommendations").$type<string[]>().notNull(),
    limitations: jsonb("limitations").$type<string[]>().notNull(),
    dataFingerprint: text("data_fingerprint").notNull(),
    periodFrom: date("period_from", { mode: "string" }),
    periodTo: date("period_to", { mode: "string" }),
    /** Language the text is written in (ticket 20). null for rows made before ticket 17. */
    lang: text("lang", { enum: ["en", "ms"] }),
    createdBy: text("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check("insights_source_valid", sql`${t.source} IN ('live-ai', 'rule-based-example')`),
    check(
      "insights_question_valid",
      sql`${t.question} IS NULL OR ${t.question} IN ('top-category', 'vs-baseline', 'priorities')`,
    ),
    check("insights_lang_valid", sql`${t.lang} IS NULL OR ${t.lang} IN ('en', 'ms')`),
    check(
      "insights_text_arrays",
      sql`jsonb_typeof(${t.findings}) = 'array' AND jsonb_typeof(${t.recommendations}) = 'array' AND jsonb_typeof(${t.limitations}) = 'array'`,
    ),
    index("insights_created_at_idx").on(t.createdAt),
  ],
);

/** One row per AI request, counted per user per hour (ticket 17). */
export const aiRequests = pgTable(
  "ai_requests",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: text("user_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ai_requests_user_created_idx").on(t.userId, t.createdAt),
    index("ai_requests_created_idx").on(t.createdAt),
  ],
);

export type DailyRecordRow = typeof dailyRecords.$inferSelect;
export type NewDailyRecordRow = typeof dailyRecords.$inferInsert;

/**
 * App role for each staff account (ticket 15, D6). Neon Auth holds the account itself
 * (neon_auth schema); its built-in Admin plugin only knows "admin" and "user", so the
 * three app roles live here. A user with no row has no access.
 */
export const STAFF_ROLES = ["officer", "director", "admin"] as const;

export const userRoles = pgTable(
  "user_roles",
  {
    /** Neon Auth user id (neon_auth.user.id). */
    userId: text("user_id").primaryKey(),
    role: text("role", { enum: STAFF_ROLES }).notNull(),
    updatedBy: text("updated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("user_roles_role_valid", sql`${t.role} IN ('officer', 'director', 'admin')`)],
);

/**
 * Sign-in attempts, for the rate limit (ticket 15). Counts live in Postgres because Vercel runs
 * many short-lived copies that share no memory. The email is stored only as a SHA-256 hash.
 * Rows older than a day are deleted.
 */
export const signInAttempts = pgTable(
  "sign_in_attempts",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    emailHash: text("email_hash").notNull(),
    ip: text("ip"),
    succeeded: boolean("succeeded").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("sign_in_attempts_email_created_idx").on(t.emailHash, t.createdAt),
    index("sign_in_attempts_ip_created_idx").on(t.ip, t.createdAt),
  ],
);
