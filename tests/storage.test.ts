import { describe, expect, it } from "vitest";
import demo from "@/data/demo.json";
import { fingerprint } from "@/lib/fingerprint";
import { INSIGHT_KEY, LEGACY_KEY, loadInsight, saveInsight, type KeyValueStore } from "@/lib/storage";
import type { DailyRecord, SavedInsight } from "@/lib/types";

function fakeStore(initial: Record<string, string> = {}, failWrites = false): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      if (failWrites) throw new Error("QuotaExceeded");
      data[k] = v;
    },
  };
}

const insight: SavedInsight = {
  source: "rule-based-example",
  createdAt: "2026-12-04T10:00:00.000Z",
  dataFingerprint: "abc",
  question: null,
  findings: ["f"],
  recommendations: ["r"],
  limitations: ["l"],
};

describe("insight storage (records live in the database since ticket 16)", () => {
  it("starts empty", () => {
    expect(loadInsight(fakeStore())).toEqual({ insight: null, notice: null });
  });
  it("round-trips the latest insight", () => {
    const s = fakeStore();
    expect(saveInsight(s, insight)).toBe(true);
    expect(loadInsight(s).insight).toEqual(insight);
    saveInsight(s, null);
    expect(loadInsight(s).insight).toBeNull();
  });
  it("picks up the insight saved by v1 alongside browser records", () => {
    const s = fakeStore({ [LEGACY_KEY]: JSON.stringify({ schemaVersion: 1, records: [], lastInsight: insight }) });
    expect(loadInsight(s).insight).toEqual(insight);
  });
  it("ignores unreadable or invalid saved data", () => {
    expect(loadInsight(fakeStore({ [INSIGHT_KEY]: "{not json" })).insight).toBeNull();
    expect(loadInsight(fakeStore({ [INSIGHT_KEY]: JSON.stringify({ source: "x" }) })).insight).toBeNull();
  });
  it("reports when the browser cannot save", () => {
    expect(loadInsight(null).notice).toBe("storage-unavailable");
    expect(saveInsight(fakeStore({}, true), insight)).toBe(false);
  });
});

describe("fingerprint", () => {
  it("changes when data changes and ignores order", () => {
    const records = demo.records as DailyRecord[];
    const a = fingerprint(records);
    expect(fingerprint([...records].reverse())).toBe(a);
    const edited = records.map((r, i) => (i === 0 ? { ...r, riceKg: r.riceKg + 1 } : r));
    expect(fingerprint(edited)).not.toBe(a);
  });
});
