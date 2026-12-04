"use server";
// Daily records, shared by every signed-in staff member (ticket 16). Every action checks the session
// and the role on the server first (ARCHITECTURE.md 15.2), validates with the same Zod rules as the
// form, then writes through lib/records-db.ts. Each answer carries the current list of records, so
// every open page shows what is really in the database.
import { z } from "zod";
import { getDb } from "@/db/client";
import type { Permission } from "@/lib/auth/roles";
import { checkAccess } from "@/lib/auth/staff";
import { deleteRecord, insertRecord, listRecords, resetDemoRecords, updateRecord } from "@/lib/records-db";
import type { DailyRecord } from "@/lib/types";
import { recordInputSchema, type FieldErrors, type RecordInput } from "@/lib/validation";

export type RecordsError =
  | "signed-out"
  | "forbidden"
  | "invalid"
  | "duplicate-date"
  | "future-date"
  | "not-found"
  | "conflict"
  | "server";

export type RecordsResult =
  | { ok: true; records: DailyRecord[] }
  | { ok: false; error: RecordsError; fieldErrors?: FieldErrors; records?: DailyRecord[] };

/** Today's date in Malaysia, where the records are kept (the server itself runs in UTC). */
export async function malaysiaToday(now: Date = new Date()): Promise<string> {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(now);
}

const id = z.string().uuid();
const version = z.iso.datetime({ offset: true });

async function guard(permission: Permission): Promise<{ userId: string } | RecordsResult> {
  const access = await checkAccess(permission);
  if (!access.ok) return { ok: false, error: access.reason === "signed-out" ? "signed-out" : "forbidden" };
  return { userId: access.staff.userId };
}

function failed(where: string, e: unknown): RecordsResult {
  const ref = crypto.randomUUID().slice(0, 8);
  const o = (e ?? {}) as { name?: string; code?: string; cause?: { code?: string } };
  console.error(`[records ${where} ${ref}]`, { name: o.name, code: o.cause?.code ?? o.code });
  return { ok: false, error: "server" };
}

async function validInput(raw: unknown): Promise<{ value: RecordInput } | RecordsResult> {
  const parsed = recordInputSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof RecordInput | undefined;
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, error: "invalid", fieldErrors };
  }
  if (parsed.data.date > (await malaysiaToday())) {
    return { ok: false, error: "future-date", fieldErrors: { date: "Choose a date that is not in the future." } };
  }
  return { value: parsed.data };
}

const DUPLICATE: FieldErrors = { date: "A record for this date already exists. Edit that record instead." };

/** Anyone who can see the dashboard can reload the shared list. */
export async function listRecordsAction(): Promise<RecordsResult> {
  const g = await guard("viewDashboard");
  if (!("userId" in g)) return g;
  try {
    return { ok: true, records: await listRecords(getDb()) };
  } catch (e) {
    return failed("list", e);
  }
}

export async function addRecordAction(raw: unknown): Promise<RecordsResult> {
  const g = await guard("editRecords");
  if (!("userId" in g)) return g;
  const v = await validInput(raw);
  if (!("value" in v)) return v;
  try {
    const db = getDb();
    const r = await insertRecord(db, v.value, g.userId);
    const records = await listRecords(db);
    if (!r.ok) return { ok: false, error: "duplicate-date", fieldErrors: DUPLICATE, records };
    return { ok: true, records };
  } catch (e) {
    return failed("add", e);
  }
}

export async function updateRecordAction(recordId: unknown, expectedUpdatedAt: unknown, raw: unknown): Promise<RecordsResult> {
  const g = await guard("editRecords");
  if (!("userId" in g)) return g;
  const ids = z.object({ recordId: id, expectedUpdatedAt: version }).safeParse({ recordId, expectedUpdatedAt });
  if (!ids.success) return { ok: false, error: "invalid" };
  const v = await validInput(raw);
  if (!("value" in v)) return v;
  try {
    const db = getDb();
    const r = await updateRecord(db, ids.data.recordId, v.value, g.userId, ids.data.expectedUpdatedAt);
    const records = await listRecords(db);
    if (r.ok) return { ok: true, records };
    if (r.reason === "duplicate-date") return { ok: false, error: "duplicate-date", fieldErrors: DUPLICATE, records };
    return { ok: false, error: r.reason, records };
  } catch (e) {
    return failed("update", e);
  }
}

export async function deleteRecordAction(recordId: unknown): Promise<RecordsResult> {
  const g = await guard("editRecords");
  if (!("userId" in g)) return g;
  const parsed = id.safeParse(recordId);
  if (!parsed.success) return { ok: false, error: "invalid" };
  try {
    const db = getDb();
    const found = await deleteRecord(db, parsed.data);
    const records = await listRecords(db);
    return found ? { ok: true, records } : { ok: false, error: "not-found", records };
  } catch (e) {
    return failed("delete", e);
  }
}

/** Admin only. Demo rows only: records entered by staff are kept. */
export async function resetDemoAction(): Promise<RecordsResult> {
  const g = await guard("resetDemoData");
  if (!("userId" in g)) return g;
  try {
    const db = getDb();
    await resetDemoRecords(db);
    return { ok: true, records: await listRecords(db) };
  } catch (e) {
    return failed("reset", e);
  }
}
