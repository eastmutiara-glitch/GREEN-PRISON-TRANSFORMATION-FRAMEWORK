import demo from "@/data/demo.json";
import { storedStateSchema } from "./validation";
import type { DailyRecord, StoredState } from "./types";

export const STORAGE_KEY = "gp.records.v1";
export const BACKUP_KEY = "gp.records.backup";

export type LoadNotice = "replaced-invalid" | "storage-unavailable" | null;

export function demoState(): StoredState {
  return { schemaVersion: 1, records: demo.records as DailyRecord[], lastInsight: null };
}

/** Minimal Storage interface so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

/**
 * Read saved state. First visit: seed with demo data.
 * Unreadable or invalid data: back it up, load demo data, report a notice.
 */
export function loadState(store: KeyValueStore | null): { state: StoredState; notice: LoadNotice } {
  if (!store) return { state: demoState(), notice: "storage-unavailable" };
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return { state: demoState(), notice: "storage-unavailable" };
  }
  if (raw === null) {
    const state = demoState();
    const saved = saveState(store, state);
    return { state, notice: saved ? null : "storage-unavailable" };
  }
  try {
    const parsed = storedStateSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return { state: parsed.data as StoredState, notice: null };
  } catch {
    // fall through to recovery
  }
  try {
    store.setItem(BACKUP_KEY, raw);
  } catch {
    // backup is best effort
  }
  const state = demoState();
  saveState(store, state);
  return { state, notice: "replaced-invalid" };
}

/** Returns false if the browser refused to save (private mode, storage full). */
export function saveState(store: KeyValueStore | null, state: StoredState): boolean {
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function browserStore(): KeyValueStore | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}
