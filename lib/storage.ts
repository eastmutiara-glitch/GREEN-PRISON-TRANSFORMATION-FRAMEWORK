// Browser storage. Since ticket 16 the daily records live in the shared database; the browser keeps
// only the latest insight, until ticket 17 moves that to the database too.
import { savedInsightSchema } from "./validation";
import type { SavedInsight } from "./types";

export const INSIGHT_KEY = "gp.insight.v1";
/** Where v1 kept records and the insight together. Only the insight is read from it, once. */
export const LEGACY_KEY = "gp.records.v1";

export type LoadNotice = "storage-unavailable" | null;

/** Minimal Storage interface so tests can pass a fake. */
export type KeyValueStore = Pick<Storage, "getItem" | "setItem">;

function parseInsight(raw: string | null, pick: (v: unknown) => unknown = (v) => v): SavedInsight | null {
  if (raw === null) return null;
  try {
    const parsed = savedInsightSchema.safeParse(pick(JSON.parse(raw)));
    return parsed.success ? (parsed.data as SavedInsight) : null;
  } catch {
    return null;
  }
}

/** The latest insight saved in this browser, or null. Invalid saved data is ignored. */
export function loadInsight(store: KeyValueStore | null): { insight: SavedInsight | null; notice: LoadNotice } {
  if (!store) return { insight: null, notice: "storage-unavailable" };
  try {
    const own = store.getItem(INSIGHT_KEY);
    if (own !== null) return { insight: parseInsight(own), notice: null };
    const legacy = parseInsight(store.getItem(LEGACY_KEY), (v) => (v as { lastInsight?: unknown })?.lastInsight);
    return { insight: legacy, notice: null };
  } catch {
    return { insight: null, notice: "storage-unavailable" };
  }
}

/** Returns false if the browser refused to save (private mode, storage full). */
export function saveInsight(store: KeyValueStore | null, insight: SavedInsight | null): boolean {
  if (!store) return false;
  try {
    store.setItem(INSIGHT_KEY, JSON.stringify(insight));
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
