// Ticket 17: shared insights and the live AI request limit in Postgres (PGlite, built from the
// committed migrations), and the role checks on the AI Advisor server actions.
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccessResult } from "@/lib/auth/staff";
import {
  AI_ALL_USERS_PER_DAY,
  AI_PER_USER_PER_HOUR,
  latestInsight,
  saveInsight,
  takeAiRequest,
  type NewInsight,
} from "@/lib/insights-db";
import { insertRecord } from "@/lib/records-db";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({ access: null as unknown, db: null as unknown, lang: "en" as "en" | "ms" }));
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
vi.mock("@/lib/i18n/server", () => ({ getLang: async () => state.lang }));

const actions = await import("@/app/(staff)/ai-advisor/actions");

async function freshDb() {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: "db/migrations" });
  return db;
}
type Db = Awaited<ReturnType<typeof freshDb>>;

const staff = (role: "officer" | "director" | "admin"): AccessResult => ({
  ok: true,
  staff: { userId: `${role}-id`, name: role, email: `${role}@example.com`, role },
});

const insight = (over: Partial<NewInsight> = {}): NewInsight => ({
  source: "live-ai",
  question: null,
  findings: ["f"],
  recommendations: ["r"],
  limitations: ["l"],
  dataFingerprint: "fp",
  periodFrom: "2026-11-01",
  periodTo: "2026-11-28",
  lang: "en",
  ...over,
});

let db: Db;
beforeEach(async () => {
  db = await freshDb();
  state.db = db;
  state.access = staff("officer");
  state.lang = "en";
});

describe("shared insights", () => {
  it("returns null when there is none, and the newest one otherwise", async () => {
    expect(await latestInsight(db)).toBeNull();
    await saveInsight(db, insight({ findings: ["old"] }), "a");
    await db.execute(sql`update insights set created_at = now() - interval '1 hour'`);
    await saveInsight(db, insight({ findings: ["new"], lang: "ms", source: "rule-based-example" }), "b");
    const latest = await latestInsight(db);
    expect(latest).toMatchObject({ findings: ["new"], lang: "ms", source: "rule-based-example" });
  });

  it("refuses a language other than en or ms", async () => {
    await expect(saveInsight(db, insight({ lang: "fr" as never }), "a")).rejects.toThrow();
  });
});

describe("live AI request limit", () => {
  it("allows each person a set number an hour, and counts refused requests too", async () => {
    const now = new Date("2026-12-01T10:00:00Z");
    for (let i = 0; i < AI_PER_USER_PER_HOUR; i++) expect(await takeAiRequest(db, "u1", now)).toBe(true);
    expect(await takeAiRequest(db, "u1", now)).toBe(false);
    expect(await takeAiRequest(db, "u2", now)).toBe(true);
    // An hour and a minute later the first person may ask again.
    expect(await takeAiRequest(db, "u1", new Date(now.getTime() + 61 * 60 * 1000))).toBe(true);
  });

  it("does not let one person's refused requests use up everyone's daily budget", async () => {
    const now = new Date("2026-12-01T10:00:00Z");
    for (let i = 0; i < AI_ALL_USERS_PER_DAY + 20; i++) await takeAiRequest(db, "hammer", now);
    expect(await takeAiRequest(db, "colleague", now)).toBe(true);
  });

  it("prunes requests older than a day", async () => {
    await takeAiRequest(db, "u1", new Date("2026-12-01T10:00:00Z"));
    await takeAiRequest(db, "u1", new Date("2026-12-03T10:00:00Z"));
    const rows = await db.execute(sql`select count(*)::int as n from ai_requests`);
    expect((rows as unknown as { rows: { n: number }[] }).rows[0].n).toBe(1);
  });

  it("caps all staff together per day", async () => {
    const now = new Date("2026-12-01T10:00:00Z");
    for (let i = 0; i < AI_ALL_USERS_PER_DAY; i++) await takeAiRequest(db, `user-${i}`, now);
    expect(await takeAiRequest(db, "someone-new", now)).toBe(false);
    expect(await takeAiRequest(db, "someone-new", new Date(now.getTime() + 25 * 60 * 60 * 1000))).toBe(true);
  });
});

describe("AI Advisor actions", () => {
  it("reads the latest insight for every role, and refuses when signed out", async () => {
    await saveInsight(db, insight(), "a");
    for (const role of ["officer", "director", "admin"] as const) {
      state.access = staff(role);
      const r = await actions.latestInsightAction();
      expect(r.ok && r.insight?.findings).toEqual(["f"]);
    }
    state.access = { ok: false, reason: "signed-out" };
    expect(await actions.latestInsightAction()).toEqual({ ok: false, error: "signed-out" });
  });

  it("says when there are no records for an example", async () => {
    expect(await actions.exampleInsightAction(null)).toEqual({ ok: false, error: "no-records" });
  });

  it("rejects an unknown question", async () => {
    expect(await actions.exampleInsightAction("drop table")).toEqual({ ok: false, error: "invalid" });
  });

  it("builds and saves a rule-based example in the reader's language, for everyone to see", async () => {
    await insertRecord(
      db,
      {
        date: "2026-11-01",
        vegetablePrepKg: 300,
        fishPrepKg: 240,
        riceKg: 160,
        leftoverVegKg: 60,
        compostedKg: 200,
        otherFoodRecoveryKg: 20,
        recyclablesKg: null,
        avoidedExpenditureRm: 100,
        interventionCostRm: null,
        newlyTrainedInmates: 3,
      },
      "officer-id",
    );
    state.access = staff("director");
    state.lang = "ms";
    const r = await actions.exampleInsightAction("top-category");
    expect(r.ok).toBe(true);
    const latest = await latestInsight(db);
    expect(latest).toMatchObject({ source: "rule-based-example", question: "top-category", lang: "ms", periodFrom: "2026-11-01" });
    expect(latest?.findings.length).toBeGreaterThan(0);
    // Asking again with nothing changed does not add another row.
    await actions.exampleInsightAction("top-category");
    const rows = await db.execute(sql`select count(*)::int as n from insights`);
    expect((rows as unknown as { rows: { n: number }[] }).rows[0].n).toBe(1);
  });
});
