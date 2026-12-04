// Ticket 20: English / Bahasa Malaysia. Both languages must have the same texts, the fixed
// checking messages must all have a translation, and English stays the default.
import { describe, expect, it } from "vitest";
import demo from "@/data/demo.json";
import { aggregateForAI } from "@/lib/calculations";
import { fmtDate } from "@/lib/format";
import { langFromCookieString, parseLang } from "@/lib/i18n/config";
import { en, messages, ms, translateKnown } from "@/lib/i18n/messages";
import { ruleBasedInsights } from "@/lib/rule-based-insights";
import type { DailyRecord } from "@/lib/types";
import { validateRecord } from "@/lib/validation";

/** Every key path with the kind of value it holds. */
function shape(o: unknown, prefix = ""): string[] {
  if (Array.isArray(o)) return [`${prefix}:array${o.length}`];
  if (typeof o === "function") return [`${prefix}:function${o.length}`];
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => shape(v, `${prefix}.${k}`));
  return [`${prefix}:${typeof o}`];
}

describe("language texts", () => {
  it("Bahasa Malaysia has exactly the same texts as English (except the translation table)", () => {
    const strip = (keys: string[]) => keys.filter((k) => !k.startsWith(".known"));
    expect(strip(shape(ms))).toEqual(strip(shape(en)));
  });

  it("no Bahasa Malaysia text is left empty or still in English", () => {
    const leaves = (o: unknown): string[] =>
      typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(leaves) : [];
    const msTexts = leaves(ms);
    expect(msTexts.every((t) => t.trim().length > 0)).toBe(true);
    // Words that only appear in English sentences.
    const english = msTexts.filter((t) => /\b(the|and|with|records?|please|enter)\b/i.test(t));
    expect(english).toEqual([]);
  });

  it("the app title is the agreed one in each language", () => {
    expect(en.brand.appName).toBe("GREEN PRISON DASHBOARD");
    expect(ms.brand.appName).toBe("DASHBOARD PENJARA HIJAU");
  });

  it("English is the default and only en or ms are accepted", () => {
    expect(parseLang(undefined)).toBe("en");
    expect(parseLang("fr")).toBe("en");
    expect(parseLang("ms")).toBe("ms");
    expect(langFromCookieString("a=1; gp-lang=ms; b=2")).toBe("ms");
    expect(langFromCookieString("gp-lang=<script>")).toBe("en");
    expect(langFromCookieString("")).toBe("en");
  });

  it("every data entry checking message has a Bahasa Malaysia version", () => {
    const today = "2026-12-04";
    const bad = [
      { date: "2026-02-30" },
      { date: "2099-01-01" },
      { date: "2026-11-01", vegetablePrepKg: -1, fishPrepKg: 1e9, riceKg: 1, leftoverVegKg: 1, compostedKg: 1, otherFoodRecoveryKg: 0, newlyTrainedInmates: 1.5 },
      { date: "2026-11-01", vegetablePrepKg: 1, fishPrepKg: 1, riceKg: 1, leftoverVegKg: 1, compostedKg: 10, otherFoodRecoveryKg: 0 },
    ];
    const existing = [{ ...(demo.records[0] as DailyRecord), date: "2026-11-01", id: "x" }];
    const seen = new Set<string>();
    for (const input of [...bad, { ...bad[3], compostedKg: 0 }]) {
      const r = validateRecord(input, existing, { today });
      if (!r.ok) Object.values(r.errors).forEach((m) => seen.add(m!));
    }
    expect(seen.size).toBeGreaterThan(4);
    for (const m of seen) expect(translateKnown(m, "ms"), m).not.toBe(m);
    expect(translateKnown("Some unknown text", "ms")).toBe("Some unknown text");
    expect(translateKnown("Choose a valid date.", "en")).toBe("Choose a valid date.");
  });
});

describe("formatting and the rule-based example", () => {
  const metrics = aggregateForAI(demo.records as DailyRecord[], 1.2)!;

  it("dates use Malay month names", () => {
    expect(fmtDate("2026-08-05")).toBe("5 Aug 2026");
    expect(fmtDate("2026-08-05", true, "ms")).toBe("5 Ogo 2026");
    expect(fmtDate("2026-12-31", false, "ms")).toBe("31 Dis");
  });

  it("the rule-based example can be written in Bahasa Malaysia with the same figures", () => {
    const e = ruleBasedInsights(metrics, "priorities");
    const m = ruleBasedInsights(metrics, "priorities", "ms");
    expect(m.findings).toHaveLength(e.findings.length);
    expect(m.recommendations).toHaveLength(e.recommendations.length);
    expect(m.findings[0]).toMatch(/Penyediaan sayur-sayuran ialah kategori terbesar/);
    expect(m.limitations[0]).toMatch(/bukan oleh model AI/);
    expect(m.limitations[1]).toMatch(/bukan keputusan sebenar Penjara Kajang/);
    const numbers = (xs: string[]) => xs.join(" ").match(/\d[\d,.]*/g);
    expect(numbers(m.findings)).toEqual(numbers(e.findings));
  });

  it("messages() returns the matching language", () => {
    expect(messages("en").nav.dashboard).toBe("Dashboard");
    expect(messages("ms").nav.dashboard).toBe("Papan Pemuka");
  });
});
