// Builds a fresh database from the committed migration files (in-memory Postgres via PGlite),
// then checks the constraints and the demo seed. No network or real database needed.
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { dailyRecords, insights, aiRequests } from "@/db/schema";
import { seedDemo } from "@/db/seed";
import { buildDemoSeedRows, rmToSen } from "@/db/seed-data";
import demo from "@/data/demo.json";

async function freshDb() {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: "db/migrations" });
  return db;
}

const validRow = {
  recordDate: "2027-01-01",
  vegetablePrepKg: 300,
  fishPrepKg: 240,
  riceKg: 160,
  leftoverVegKg: 60,
  compostedKg: 200,
  otherFoodRecoveryKg: 20,
};

/** Postgres error code (23505 unique, 23514 check), from the error or its cause. */
async function pgCode(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    return err.cause?.code ?? err.code;
  }
  return undefined;
}

describe("seed data", () => {
  it("maps all 28 demo days, all marked demo, money in whole sen", () => {
    const rows = buildDemoSeedRows();
    expect(rows).toHaveLength(28);
    expect(rows.every((r) => r.isDemo === true)).toBe(true);
    expect(new Set(rows.map((r) => r.recordDate)).size).toBe(28);
    const first = demo.records[0];
    expect(rows[0].avoidedExpenditureSen).toBe(Math.round((first.avoidedExpenditureRm as number) * 100));
    expect(rows.every((r) => r.avoidedExpenditureSen === null || Number.isInteger(r.avoidedExpenditureSen))).toBe(true);
  });
  it("keeps missing values as null, never zero", () => {
    expect(rmToSen(null)).toBeNull();
    const src = { records: [{ ...demo.records[0], interventionCostRm: null, newlyTrainedInmates: null }] };
    const [row] = buildDemoSeedRows(src);
    expect(row.interventionCostSen).toBeNull();
    expect(row.newlyTrainedInmates).toBeNull();
  });
  it("converts RM to sen without float drift", () => {
    expect(rmToSen(0.29)).toBe(29);
    expect(rmToSen(1234.56)).toBe(123456);
    expect(() => rmToSen(1.005)).toThrow(/fractions of a sen/);
  });
  it("rejects records that are invalid, unmarked, duplicated or too precise", () => {
    const r = demo.records[0];
    expect(() => buildDemoSeedRows({ records: [] })).toThrow(/no records/);
    expect(() => buildDemoSeedRows({})).toThrow(/no records/);
    expect(() => buildDemoSeedRows({ records: [{ ...r, isDemo: false }] })).toThrow(/not marked/);
    expect(() => buildDemoSeedRows({ records: [{ ...r, riceKg: -1 }] })).toThrow(/invalid/);
    expect(() => buildDemoSeedRows({ records: [{ ...r, compostedKg: 5000 }] })).toThrow(/invalid/);
    expect(() => buildDemoSeedRows({ records: [r, r] })).toThrow(/two records/);
    expect(() => buildDemoSeedRows({ records: [{ ...r, riceKg: 1.25 }] })).toThrow(/one decimal/);
  });
});

describe("database schema (from committed migrations)", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  beforeEach(async () => {
    db = await freshDb();
  });

  it("creates only the planned tables, with no personal-data columns", async () => {
    const tables = await db.execute<{ table_name: string }>(
      sql`select table_name from information_schema.tables where table_schema = 'public' order by table_name`,
    );
    expect(tables.rows.map((t) => t.table_name)).toEqual(["ai_requests", "daily_records", "insights", "sign_in_attempts", "user_roles"]);
    const cols = await db.execute<{ column_name: string }>(
      sql`select column_name from information_schema.columns where table_schema = 'public'`,
    );
    const names = cols.rows.map((c) => c.column_name);
    expect(names.filter((n) => /name|ic_|nric|inmate_id|prisoner/.test(n))).toEqual([]);
  });

  it("seeds 28 demo days, and re-running adds nothing", async () => {
    expect(await seedDemo(db)).toBe(28);
    expect(await seedDemo(db)).toBe(0);
    const rows = await db.select().from(dailyRecords);
    expect(rows).toHaveLength(28);
    expect(rows.every((r) => r.isDemo)).toBe(true);
    expect(typeof rows[0].vegetablePrepKg).toBe("number");
  });

  it("does not overwrite a real record on the same date when seeding", async () => {
    const date = demo.records[0].date;
    await db.insert(dailyRecords).values({ ...validRow, recordDate: date, isDemo: false });
    expect(await seedDemo(db)).toBe(27);
    const [row] = await db.select().from(dailyRecords).where(sql`${dailyRecords.recordDate} = ${date}`);
    expect(row.isDemo).toBe(false);
  });

  it("enforces one record per date", async () => {
    await db.insert(dailyRecords).values(validRow);
    expect(await pgCode(db.insert(dailyRecords).values(validRow))).toBe("23505");
  });

  it("rejects negative values", async () => {
    expect(await pgCode(db.insert(dailyRecords).values({ ...validRow, riceKg: -1 }))).toBe("23514");
    expect(await pgCode(db.insert(dailyRecords).values({ ...validRow, recyclablesKg: -0.1 }))).toBe("23514");
    expect(await pgCode(db.insert(dailyRecords).values({ ...validRow, interventionCostSen: -1 }))).toBe("23514");
    expect(await pgCode(db.insert(dailyRecords).values({ ...validRow, newlyTrainedInmates: -1 }))).toBe("23514");
  });

  it("rejects food recovery above food waste generated", async () => {
    expect(await pgCode(db.insert(dailyRecords).values({ ...validRow, compostedKg: 761 }))).toBe("23514");
    expect(await pgCode(db.insert(dailyRecords).values({ ...validRow, compostedKg: 740, otherFoodRecoveryKg: 20 }))).toBeUndefined();
  });

  it("allows null optional values and keeps them null", async () => {
    await db.insert(dailyRecords).values(validRow);
    const [row] = await db.select().from(dailyRecords);
    expect(row.recyclablesKg).toBeNull();
    expect(row.avoidedExpenditureSen).toBeNull();
    expect(row.newlyTrainedInmates).toBeNull();
    expect(row.isDemo).toBe(false);
  });

  it("checks insight source, question and text arrays", async () => {
    const ok = {
      source: "rule-based-example" as const,
      question: null,
      findings: ["a"],
      recommendations: ["b"],
      limitations: ["c"],
      dataFingerprint: "x",
    };
    expect(await pgCode(db.insert(insights).values(ok))).toBeUndefined();
    expect(await pgCode(db.insert(insights).values({ ...ok, source: "made-up" as "live-ai" }))).toBe("23514");
    expect(await pgCode(db.insert(insights).values({ ...ok, question: "anything" as "priorities" }))).toBe("23514");
    expect(await pgCode(db.insert(insights).values({ ...ok, findings: "text" as unknown as string[] }))).toBe("23514");
  });

  it("records AI requests per user", async () => {
    await db.insert(aiRequests).values([{ userId: "u1" }, { userId: "u1" }, { userId: "u2" }]);
    const res = await db.execute<{ n: number }>(sql`select count(*)::int as n from ai_requests where user_id = 'u1'`);
    expect(res.rows[0].n).toBe(2);
  });
});
