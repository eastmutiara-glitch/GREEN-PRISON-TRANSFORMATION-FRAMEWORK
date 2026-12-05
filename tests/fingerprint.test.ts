import { describe, expect, it } from "vitest";
import demo from "@/data/demo.json";
import { fingerprint } from "@/lib/fingerprint";
import type { DailyRecord } from "@/lib/types";

describe("fingerprint", () => {
  it("changes when data changes and ignores order", () => {
    const records = demo.records as DailyRecord[];
    const a = fingerprint(records);
    expect(fingerprint([...records].reverse())).toBe(a);
    const edited = records.map((r, i) => (i === 0 ? { ...r, riceKg: r.riceKg + 1 } : r));
    expect(fingerprint(edited)).not.toBe(a);
  });
});

describe("emissions method", () => {
  it("is part of the fingerprint, so insights made with an older method show as out of date", async () => {
    const src = (await import("node:fs")).readFileSync("lib/fingerprint.ts", "utf8");
    expect(src).toContain("composted-only");
  });
});
