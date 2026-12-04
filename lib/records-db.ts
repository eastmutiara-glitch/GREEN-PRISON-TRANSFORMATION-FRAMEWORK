// Daily records in Postgres (ticket 16). Pure database functions, no session checks: the server
// actions in app/(staff)/data-entry/actions.ts check the role first, then call these.
// Money is stored as whole sen and shown as RM; kilograms are stored to one decimal place.
import { and, asc, eq, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { dailyRecords, type DailyRecordRow, type NewDailyRecordRow } from "@/db/schema";
import { buildDemoSeedRows, rmToSen } from "@/db/seed-data";
import type { DailyRecord } from "@/lib/types";
import type { RecordInput } from "@/lib/validation";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any>;

const senToRm = (sen: number | null) => (sen === null ? null : sen / 100);

export function rowToRecord(r: DailyRecordRow): DailyRecord {
  return {
    id: r.id,
    date: r.recordDate,
    vegetablePrepKg: Number(r.vegetablePrepKg),
    fishPrepKg: Number(r.fishPrepKg),
    riceKg: Number(r.riceKg),
    leftoverVegKg: Number(r.leftoverVegKg),
    compostedKg: Number(r.compostedKg),
    otherFoodRecoveryKg: Number(r.otherFoodRecoveryKg),
    recyclablesKg: r.recyclablesKg === null ? null : Number(r.recyclablesKg),
    avoidedExpenditureRm: senToRm(r.avoidedExpenditureSen),
    interventionCostRm: senToRm(r.interventionCostSen),
    newlyTrainedInmates: r.newlyTrainedInmates,
    isDemo: r.isDemo,
    updatedAt: new Date(r.updatedAt).toISOString(),
  };
}

/** The columns a staff member sets. Input must already have passed recordInputSchema. */
function inputColumns(input: RecordInput) {
  return {
    recordDate: input.date,
    vegetablePrepKg: input.vegetablePrepKg,
    fishPrepKg: input.fishPrepKg,
    riceKg: input.riceKg,
    leftoverVegKg: input.leftoverVegKg,
    compostedKg: input.compostedKg,
    otherFoodRecoveryKg: input.otherFoodRecoveryKg,
    recyclablesKg: input.recyclablesKg,
    avoidedExpenditureSen: rmToSen(input.avoidedExpenditureRm),
    interventionCostSen: rmToSen(input.interventionCostRm),
    newlyTrainedInmates: input.newlyTrainedInmates,
  } satisfies Partial<NewDailyRecordRow>;
}

export async function listRecords(db: Db): Promise<DailyRecord[]> {
  const rows = await db.select().from(dailyRecords).orderBy(asc(dailyRecords.recordDate));
  return rows.map(rowToRecord);
}

/** Postgres unique violation (another record already has this date). */
function isDuplicateDate(e: unknown): boolean {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.cause?.code ?? err.code) === "23505";
}

export type WriteResult = { ok: true; record: DailyRecord } | { ok: false; reason: "duplicate-date" | "not-found" | "conflict" };

export async function insertRecord(db: Db, input: RecordInput, userId: string): Promise<WriteResult> {
  try {
    const [row] = await db
      .insert(dailyRecords)
      .values({ ...inputColumns(input), isDemo: false, createdBy: userId, updatedBy: userId })
      .returning();
    return { ok: true, record: rowToRecord(row) };
  } catch (e) {
    if (isDuplicateDate(e)) return { ok: false, reason: "duplicate-date" };
    throw e;
  }
}

/**
 * Saves an edit only if nobody changed the record since `expectedUpdatedAt` (the version the
 * editor loaded), so two officers cannot silently overwrite each other. An edited demo row stops
 * being demo data.
 */
export async function updateRecord(
  db: Db,
  id: string,
  input: RecordInput,
  userId: string,
  expectedUpdatedAt: string,
): Promise<WriteResult> {
  try {
    const [row] = await db
      .update(dailyRecords)
      .set({ ...inputColumns(input), isDemo: false, updatedBy: userId, updatedAt: sql`now()` })
      .where(
        and(
          eq(dailyRecords.id, id),
          sql`date_trunc('milliseconds', ${dailyRecords.updatedAt}) = ${new Date(expectedUpdatedAt).toISOString()}::timestamptz`,
        ),
      )
      .returning();
    if (row) return { ok: true, record: rowToRecord(row) };
  } catch (e) {
    if (isDuplicateDate(e)) return { ok: false, reason: "duplicate-date" };
    throw e;
  }
  const [exists] = await db.select({ id: dailyRecords.id }).from(dailyRecords).where(eq(dailyRecords.id, id));
  return { ok: false, reason: exists ? "conflict" : "not-found" };
}

export async function deleteRecord(db: Db, id: string): Promise<boolean> {
  const deleted = await db.delete(dailyRecords).where(eq(dailyRecords.id, id)).returning({ id: dailyRecords.id });
  return deleted.length > 0;
}

/**
 * Admin "reset to sample data": demo rows only. Removes every demo row (including demo rows that
 * were deleted or changed), then puts the original demo days back on dates that have no staff
 * record. Records entered by staff are never touched.
 */
export async function resetDemoRecords(db: Db, userId: string | null = null): Promise<void> {
  // Build (and check) the rows before anything is deleted.
  const rows = buildDemoSeedRows().map((r) => ({ ...r, createdBy: userId, updatedBy: userId }));
  const remove = (d: Db) => d.delete(dailyRecords).where(eq(dailyRecords.isDemo, true));
  const insert = (d: Db) => d.insert(dailyRecords).values(rows).onConflictDoNothing({ target: dailyRecords.recordDate });
  // Both steps in one transaction, so a failure never leaves the database without its demo rows.
  // neon-http has no interactive transactions but runs a batch as one; other drivers (PGlite in
  // tests) use a normal transaction.
  const batchable = db as unknown as { batch?: (queries: unknown[]) => Promise<unknown> };
  if (typeof batchable.batch === "function") {
    await batchable.batch([remove(db), insert(db)]);
  } else {
    await db.transaction(async (tx) => {
      await remove(tx as unknown as Db);
      await insert(tx as unknown as Db);
    });
  }
}
