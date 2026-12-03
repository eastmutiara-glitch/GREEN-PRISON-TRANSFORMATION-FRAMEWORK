import { describe, expect, it } from "vitest";
import { BACKUP_KEY, loadState, saveState, STORAGE_KEY, type KeyValueStore } from "@/lib/storage";
import { fingerprint } from "@/lib/fingerprint";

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

describe("storage", () => {
  it("seeds demo data on first visit", () => {
    const s = fakeStore();
    const { state, notice } = loadState(s);
    expect(state.records).toHaveLength(28);
    expect(notice).toBeNull();
    expect(s.data[STORAGE_KEY]).toBeDefined();
  });
  it("round-trips saved state", () => {
    const s = fakeStore();
    const { state } = loadState(s);
    saveState(s, { ...state, records: state.records.slice(0, 3) });
    expect(loadState(s).state.records).toHaveLength(3);
  });
  it("recovers from corrupt JSON and keeps a backup", () => {
    const s = fakeStore({ [STORAGE_KEY]: "{not json" });
    const { state, notice } = loadState(s);
    expect(notice).toBe("replaced-invalid");
    expect(state.records).toHaveLength(28);
    expect(s.data[BACKUP_KEY]).toBe("{not json");
  });
  it("recovers from a wrong schema version", () => {
    const s = fakeStore({ [STORAGE_KEY]: JSON.stringify({ schemaVersion: 99, records: [] }) });
    expect(loadState(s).notice).toBe("replaced-invalid");
  });
  it("treats two records on one date as invalid saved data", () => {
    const first = loadState(fakeStore()).state;
    const dup = { ...first, records: [...first.records, { ...first.records[0], id: "copy" }] };
    expect(loadState(fakeStore({ [STORAGE_KEY]: JSON.stringify(dup) })).notice).toBe("replaced-invalid");
  });
  it("works in memory when storage is unavailable", () => {
    expect(loadState(null).notice).toBe("storage-unavailable");
    expect(loadState(fakeStore({}, true)).notice).toBe("storage-unavailable");
  });
});

describe("fingerprint", () => {
  it("changes when data changes and ignores order", () => {
    const { state } = loadState(fakeStore());
    const a = fingerprint(state.records);
    expect(fingerprint([...state.records].reverse())).toBe(a);
    const edited = state.records.map((r, i) => (i === 0 ? { ...r, riceKg: r.riceKg + 1 } : r));
    expect(fingerprint(edited)).not.toBe(a);
  });
});
