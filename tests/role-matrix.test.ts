// Ticket 18: role tests for every page gate, server action and API route.
// Only the session and the database are faked. checkAccess, requirePage and the role matrix are the
// real ones, so this tests the same code path production uses. A refused call must not touch the
// database or Neon Auth's admin API at all.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Permission } from "@/lib/auth/roles";

vi.mock("server-only", () => ({}));

type Live = { role: string | null; authRole: string | null; disabled: boolean } | null;
const state = vi.hoisted(() => ({
  session: null as null | { id: string; email: string; name: string; role?: string; banned?: boolean },
  live: null as Live,
  touched: [] as string[],
}));

// Anything that reaches the database or the admin API records itself, then fails.
const tripwire = (label: string) =>
  new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "then") return undefined;
        state.touched.push(`${label}.${String(prop)}`);
        throw new Error(`${label} touched`);
      },
    },
  );

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/db/client", () => ({ getDb: () => tripwire("db") }));
vi.mock("@/lib/auth/server", () => ({
  authConfigured: () => true,
  getAuth: () => ({ getSession: async () => ({ data: state.session ? { user: state.session } : null }) }),
  getAdminApi: () => tripwire("adminApi"),
}));
vi.mock("@/lib/auth/accounts", () => ({
  // Read by checkAccess itself, so it does not count as "touched".
  getAccountAccess: async () => state.live,
  upsertRole: async () => {
    state.touched.push("upsertRole");
    throw new Error("touched");
  },
  countActiveAdmins: async () => {
    state.touched.push("countActiveAdmins");
    throw new Error("touched");
  },
}));

const records = await import("@/app/(staff)/data-entry/actions");
const advisor = await import("@/app/(staff)/ai-advisor/actions");
const admin = await import("@/app/(staff)/admin/users/actions");
const insightsRoute = await import("@/app/api/insights/route");
const { requirePage } = await import("@/lib/auth/staff");

const UUID = "3f1c6a2e-8d4b-4c1e-9a7f-2b5d8e0c1a34";
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const validRecord = {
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
};
const post = () => new Request("http://x/api/insights", { method: "POST", body: JSON.stringify({ question: null }) });

/** Every server action and route a signed-in browser can call, with the permission it needs. */
const CASES: { name: string; permission: Permission; call: () => Promise<unknown> }[] = [
  { name: "listRecordsAction", permission: "viewDashboard", call: () => records.listRecordsAction() },
  { name: "addRecordAction", permission: "editRecords", call: () => records.addRecordAction(validRecord) },
  { name: "updateRecordAction", permission: "editRecords", call: () => records.updateRecordAction(UUID, "2026-11-01T00:00:00.000Z", validRecord) },
  { name: "deleteRecordAction", permission: "editRecords", call: () => records.deleteRecordAction(UUID) },
  { name: "resetDemoAction", permission: "resetDemoData", call: () => records.resetDemoAction() },
  { name: "latestInsightAction", permission: "generateInsights", call: () => advisor.latestInsightAction() },
  { name: "exampleInsightAction", permission: "generateInsights", call: () => advisor.exampleInsightAction(null) },
  {
    name: "createStaffAction",
    permission: "manageUsers",
    call: () => admin.createStaffAction(null, fd({ name: "A", email: "a@example.com", password: "x".repeat(16), role: "officer" })),
  },
  { name: "setRoleAction", permission: "manageUsers", call: () => admin.setRoleAction(null, fd({ userId: "u-9", role: "director" })) },
  { name: "setDisabledAction", permission: "manageUsers", call: () => admin.setDisabledAction(null, fd({ userId: "u-9", disabled: "true" })) },
  { name: "setPasswordAction", permission: "manageUsers", call: () => admin.setPasswordAction(null, fd({ userId: "u-9", password: "y".repeat(16) })) },
  { name: "GET /api/insights", permission: "generateInsights", call: () => insightsRoute.GET(new Request("http://x/api/insights")) },
  // Live AI is off in tests, so an allowed POST stops at 503 and costs nothing.
  { name: "POST /api/insights", permission: "generateInsights", call: () => insightsRoute.POST(post()) },
];

/** Reachable without a session, on purpose. Each one is limited in its own way. */
const PUBLIC_ACTIONS: Record<string, string> = {
  signInAction: "sign-in itself; rate-limited in Postgres (tests/auth.test.ts)",
  signOutAction: "only ends the caller's own session",
  requestResetAction: "same answer for any email; rate-limited (tests/password-reset.test.ts)",
  resetPasswordAction: "needs the one-hour token from the email; rate-limited",
  setLanguageAction: "only sets the visitor's own language cookie",
};

type Who = { label: string; session: typeof state.session; live: Live; role: "officer" | "director" | "admin" | null };
const user = (id: string) => ({ id, email: `${id}@example.com`, name: id });
const WHO: Who[] = [
  { label: "signed out", session: null, live: null, role: null },
  { label: "banned in Neon Auth", session: { ...user("b"), banned: true }, live: { role: "admin", authRole: "admin", disabled: false }, role: null },
  { label: "disabled in the app", session: user("d"), live: { role: "admin", authRole: "admin", disabled: true }, role: null },
  { label: "no account row", session: user("n"), live: null, role: null },
  { label: "no role", session: user("r"), live: { role: null, authRole: "user", disabled: false }, role: null },
  { label: "unknown role", session: user("x"), live: { role: "superuser", authRole: "admin", disabled: false }, role: null },
  { label: "officer", session: user("o"), live: { role: "officer", authRole: "user", disabled: false }, role: "officer" },
  { label: "director", session: user("di"), live: { role: "director", authRole: "user", disabled: false }, role: "director" },
  { label: "admin", session: user("a"), live: { role: "admin", authRole: "admin", disabled: false }, role: "admin" },
  // Neon's admin flag counts as app admin while there is no user_roles row (first-admin set-up, README).
  { label: "Neon admin with no app row", session: user("na"), live: { role: null, authRole: "admin", disabled: false }, role: "admin" },
];

const ALLOWED: Record<Permission, readonly string[]> = {
  viewDashboard: ["officer", "director", "admin"],
  useSimulator: ["officer", "director", "admin"],
  editRecords: ["officer", "admin"],
  generateInsights: ["officer", "director", "admin"],
  resetDemoData: ["admin"],
  manageUsers: ["admin"],
};

function refusedShape(r: unknown): boolean {
  if (r instanceof Response) return r.status === 401 || r.status === 403;
  const o = r as { ok?: boolean; error?: string; message?: string };
  if (o?.ok !== false) return false;
  if (o.error) return o.error === "signed-out" || o.error === "forbidden";
  return /sign in again|session|admin/i.test(o.message ?? "");
}

beforeEach(() => {
  state.touched = [];
});

describe("every server action and API route checks the role on the server", () => {
  for (const who of WHO) {
    for (const c of CASES) {
      const allowed = who.role !== null && ALLOWED[c.permission].includes(who.role);
      it(`${c.name}: ${who.label} is ${allowed ? "let through" : "refused"}`, async () => {
        state.session = who.session;
        state.live = who.live;
        const spy = vi.spyOn(console, "error").mockImplementation(() => {});
        const result = await c.call();
        spy.mockRestore();
        if (allowed) {
          expect(refusedShape(result)).toBe(false);
        } else {
          expect(refusedShape(result)).toBe(true);
          expect(state.touched).toEqual([]);
        }
      });
    }
  }

  it("signed-out callers of the API get 401, signed-in callers without the role get 403", async () => {
    state.session = null;
    expect((await insightsRoute.POST(post())).status).toBe(401);
    state.session = user("r");
    state.live = { role: null, authRole: "user", disabled: false };
    expect((await insightsRoute.POST(post())).status).toBe(403);
  });
});

describe("cross-site requests", () => {
  it("the AI route refuses a request another site's page sends, even with a valid session", async () => {
    state.session = user("a");
    state.live = { role: "admin", authRole: "admin", disabled: false };
    const req = new Request("http://x/api/insights", { method: "POST", body: "{}", headers: { "sec-fetch-site": "cross-site" } });
    expect((await insightsRoute.POST(req)).status).toBe(403);
    expect(state.touched).toEqual([]);
  });
});

describe("page gates", () => {
  const permissions = Object.keys(ALLOWED) as Permission[];
  for (const who of WHO) {
    it(`${who.label}: pages open, show "no access" or go to sign-in as the role allows`, async () => {
      state.session = who.session;
      state.live = who.live;
      for (const p of permissions) {
        const signedOut = !who.session || who.session.banned || !who.live || who.live.disabled;
        if (signedOut) {
          await expect(requirePage(p)).rejects.toThrow("REDIRECT /sign-in");
          continue;
        }
        const r = await requirePage(p);
        if (who.role && ALLOWED[p].includes(who.role)) expect(r).toMatchObject({ role: who.role });
        else expect(r).toBe(who.role ? "forbidden" : "no-role");
      }
    });
  }

  it("each protected page section is wired to the right permission", () => {
    const gate = (file: string) => readFileSync(file, "utf8").match(/requirePage\("(\w+)"\)|permission="(\w+)"/);
    const p = (file: string) => {
      const m = gate(file);
      return m?.[1] ?? m?.[2];
    };
    expect(p("app/(staff)/layout.tsx")).toBe("viewDashboard");
    expect(p("app/(staff)/data-entry/layout.tsx")).toBe("editRecords");
    expect(p("app/(staff)/admin/layout.tsx")).toBe("manageUsers");
  });
});

describe("nothing callable is left out of these tests", () => {
  function files(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const f = join(dir, n);
      return statSync(f).isDirectory() ? files(f) : [f];
    });
  }
  const skip = new Set(["node_modules", ".next", ".git", "tests", "coverage"]);
  function code(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      if (skip.has(n)) return [];
      const f = join(dir, n);
      return statSync(f).isDirectory() ? code(f) : /\.(ts|tsx|js|mjs)$/.test(n) ? [f] : [];
    });
  }
  const source = code(".");

  it("every exported server action is tested here or listed as public on purpose", () => {
    const exported = source
      .map((f) => readFileSync(f, "utf8"))
      .filter((txt) => /["']use server["']/.test(txt))
      .flatMap((txt) => {
        // A "use server" inside a function body would make an action this scan cannot name.
        const fileLevel = /^(\s*\/\/.*\n|\s*\/\*[\s\S]*?\*\/\s*)*\s*["']use server["']/.test(txt);
        if (!fileLevel) return ["<inline use server>"];
        const names = [...txt.matchAll(/export\s+(?:async\s+)?(?:function\s+(\w+)|const\s+(\w+))/g)].map((m) => m[1] ?? m[2]);
        const lists = [...txt.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim().split(/\s+as\s+/).pop()!));
        return [...names, ...lists].filter(Boolean);
      });
    const covered = new Set([...CASES.map((c) => c.name), ...Object.keys(PUBLIC_ACTIONS)]);
    expect(exported.filter((n) => !covered.has(n))).toEqual([]);
  });

  it("every API route is tested here or is the restricted auth pass-through", () => {
    const routes = files("app").filter((f) => /route\.(ts|tsx|js)$/.test(f));
    const known = ["app/api/insights/route.ts", "app/api/auth/[...path]/route.ts"];
    expect(routes.map((r) => r.replaceAll("\\", "/")).sort()).toEqual(known.sort());
  });
});
