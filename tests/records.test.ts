// Ticket 16: shared records in Postgres (PGlite, built from the committed migrations) and the
// role checks in front of them.
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dailyRecords } from "@/db/schema";
import type { AccessResult } from "@/lib/auth/staff";
import { deleteRecord, insertRecord, listRecords, resetDemoRecords, updateRecord } from "@/lib/records-db";
import type { RecordInput } from "@/lib/validation";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({ access: null as unknown, db: null as unknown }));
// The session is faked; the role decision is the real one from lib/auth/roles (as in checkAccess).
vi.mock("@/lib/auth/staff", async () => {
  const { can } = await import("@/lib/auth/roles");
  return {
    checkAccess: vi.fn(async (permission: Parameters<typeof can>[1]) => {
      const a = state.access as AccessResult;
      if (a.ok && !can(a.staff.role, permission)) return { ok: false, reason: "forbidden" };
      return a;
    }),
  };
});
vi.mock("@/db/client", () => ({ getDb: () => state.db }));

const actions = await import("@/app/(staff)/data-entry/actions");

async function freshDb() {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: "db/migrations" });
  return db;
}
type Db = Awaited<ReturnType<typeof freshDb>>;

const day: RecordInput = {
  date: "2026-11-01",
  vegetablePrepKg: 300.5,
  fishPrepKg: 240,
  riceKg: 160,
  leftoverVegKg: 60,
  compostedKg: 200,
  otherFoodRecoveryKg: 20,
  recyclablesKg: null,
  avoidedExpenditureRm: 123.45,
  interventionCostRm: null,
  newlyTrainedInmates: 3,
};

const staff = (role: "officer" | "director" | "admin"): AccessResult => ({
  ok: true,
  staff: { userId: `${role}-id`, name: role, email: `${role}@example.com`, role },
});

let db: Db;
beforeEach(async () => {
  db = await freshDb();
  state.db = db;
  state.access = staff("officer");
});

describe("records in the database", () => {
  it("saves a record with who and when, and reads it back with RM from whole sen", async () => {
    const r = await insertRecord(db, day, "officer-id");
    expect(r.ok).toBe(true);
    const [row] = await db.select().from(dailyRecords);
    expect(row.avoidedExpenditureSen).toBe(12345);
    expect(row.createdBy).toBe("officer-id");
    expect(row.updatedBy).toBe("officer-id");
    expect(row.isDemo).toBe(false);
    const [rec] = await listRecords(db);
    expect(rec).toMatchObject({ ...day, isDemo: false });
  });

  it("refuses a second record for the same date", async () => {
    await insertRecord(db, day, "a");
    expect(await insertRecord(db, day, "b")).toEqual({ ok: false, reason: "duplicate-date" });
  });

  it("saves an edit only against the version the editor loaded", async () => {
    const first = await insertRecord(db, day, "a");
    if (!first.ok) throw new Error();
    const v1 = first.record.updatedAt;
    const edited = await updateRecord(db, first.record.id, { ...day, riceKg: 150 }, "b", v1);
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error();
    expect(edited.record.riceKg).toBe(150);
    // A second editor still holding v1 is refused instead of overwriting the first edit.
    expect(await updateRecord(db, first.record.id, { ...day, riceKg: 99 }, "c", v1)).toEqual({ ok: false, reason: "conflict" });
    const [row] = await db.select().from(dailyRecords);
    expect(row.riceKg).toBe(150);
    expect(row.updatedBy).toBe("b");
  });

  it("reports an edit or delete of a record that no longer exists", async () => {
    const missing = "00000000-0000-4000-8000-000000000000";
    expect(await updateRecord(db, missing, day, "a", new Date().toISOString())).toEqual({ ok: false, reason: "not-found" });
    expect(await deleteRecord(db, missing)).toBe(false);
  });

  it("reset puts the demo days back and keeps records entered by staff", async () => {
    await resetDemoRecords(db, "admin-id");
    const demo = await listRecords(db);
    expect(demo).toHaveLength(28);
    // Staff take over one demo date and add a new one; a demo row is deleted.
    const taken = demo[0];
    expect((await updateRecord(db, taken.id, { ...day, date: taken.date }, "a", taken.updatedAt)).ok).toBe(true);
    await insertRecord(db, { ...day, date: "2025-01-01" }, "a");
    await deleteRecord(db, demo[1].id);
    await resetDemoRecords(db);
    const after = await listRecords(db);
    expect(after.filter((r) => !r.isDemo).map((r) => r.date).sort()).toEqual(["2025-01-01", taken.date].sort());
    expect(after.filter((r) => r.isDemo)).toHaveLength(27);
    expect(after.find((r) => r.date === taken.date)?.isDemo).toBe(false);
  });
});

describe("record actions check the role on the server", () => {
  it("lets an officer and an admin add, and returns the shared list", async () => {
    for (const role of ["officer", "admin"] as const) {
      state.access = staff(role);
      const r = await actions.addRecordAction({ ...day, date: role === "officer" ? "2026-11-01" : "2026-11-02" });
      expect(r.ok).toBe(true);
    }
    const r = await actions.listRecordsAction();
    expect(r.ok && r.records.map((x) => x.date)).toEqual(["2026-11-01", "2026-11-02"]);
  });

  it("refuses a director and a signed-out visitor, and writes nothing", async () => {
    state.access = staff("director");
    expect(await actions.addRecordAction(day)).toEqual({ ok: false, error: "forbidden" });
    state.access = { ok: false, reason: "signed-out" };
    expect(await actions.addRecordAction(day)).toEqual({ ok: false, error: "signed-out" });
    expect(await actions.listRecordsAction()).toEqual({ ok: false, error: "signed-out" });
    expect(await db.select().from(dailyRecords)).toHaveLength(0);
  });

  it("lets a director view the shared list", async () => {
    state.access = staff("director");
    expect((await actions.listRecordsAction()).ok).toBe(true);
  });

  it("checks the figures again on the server", async () => {
    const bad = await actions.addRecordAction({ ...day, compostedKg: 5000 });
    expect(bad).toMatchObject({ ok: false, error: "invalid" });
    expect(await actions.addRecordAction({ ...day, riceKg: 1.25 })).toMatchObject({
      ok: false,
      fieldErrors: { riceKg: "Use at most one decimal place for kilograms." },
    });
    expect(await actions.addRecordAction({ ...day, avoidedExpenditureRm: 1.234 })).toMatchObject({ ok: false, error: "invalid" });
    expect(await actions.addRecordAction({ ...day, date: "2999-01-01" })).toMatchObject({ ok: false, error: "future-date" });
    expect(await actions.addRecordAction("not an object")).toMatchObject({ ok: false, error: "invalid" });
    expect(await db.select().from(dailyRecords)).toHaveLength(0);
  });

  it("explains a duplicate date and a stale edit, with the current list", async () => {
    expect((await actions.addRecordAction(day)).ok).toBe(true);
    const dup = await actions.addRecordAction(day);
    expect(dup).toMatchObject({ ok: false, error: "duplicate-date" });
    expect(dup.records).toHaveLength(1);
    const [rec] = await listRecords(db);
    expect((await actions.updateRecordAction(rec.id, rec.updatedAt, { ...day, riceKg: 10 })).ok).toBe(true);
    expect(await actions.updateRecordAction(rec.id, rec.updatedAt, { ...day, riceKg: 20 })).toMatchObject({
      ok: false,
      error: "conflict",
    });
    expect(await actions.updateRecordAction("not-a-uuid", rec.updatedAt, day)).toEqual({ ok: false, error: "invalid" });
  });

  it("lets only an admin reset the demo data", async () => {
    for (const role of ["officer", "director"] as const) {
      state.access = staff(role);
      expect(await actions.resetDemoAction()).toEqual({ ok: false, error: "forbidden" });
    }
    expect(await db.select().from(dailyRecords)).toHaveLength(0);
    state.access = staff("admin");
    const r = await actions.resetDemoAction();
    expect(r.ok && r.records).toHaveLength(28);
  });

  it("lets an officer delete, and refuses a director", async () => {
    await actions.addRecordAction(day);
    const [rec] = await listRecords(db);
    state.access = staff("director");
    expect(await actions.deleteRecordAction(rec.id)).toEqual({ ok: false, error: "forbidden" });
    state.access = staff("officer");
    expect(await actions.deleteRecordAction(rec.id)).toEqual({ ok: true, records: [] });
  });
});
