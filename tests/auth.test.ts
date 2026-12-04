// Ticket 15: roles, the sign-in rate limit, account listing and the server-side checks on every
// route and admin action. Database parts run on in-memory Postgres (PGlite) built from the migrations.
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { signInAttempts, userRoles } from "@/db/schema";
import { countActiveAdmins, getAccountAccess, listStaffAccounts, upsertRole } from "@/lib/auth/accounts";
import { isAllowedAuthPath } from "@/lib/auth/paths";
import {
  beginSignInAttempt,
  clientIp,
  hashEmail,
  isLimited,
  markSignInSucceeded,
  MAX_FAILURES_PER_EMAIL,
  MAX_FAILURES_PER_EMAIL_AND_IP,
  MAX_FAILURES_PER_IP,
} from "@/lib/auth/rate-limit";
import { can, isRole, neonAuthRoleFor, resolveRole, STAFF_ROLES, type Permission } from "@/lib/auth/roles";

async function freshDb() {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: "db/migrations" });
  return db;
}

describe("role matrix (ARCHITECTURE.md 15.2)", () => {
  const expected: Record<Permission, string[]> = {
    viewDashboard: ["officer", "director", "admin"],
    useSimulator: ["officer", "director", "admin"],
    editRecords: ["officer", "admin"],
    generateInsights: ["officer", "director", "admin"],
    resetDemoData: ["admin"],
    manageUsers: ["admin"],
  };
  for (const [permission, allowed] of Object.entries(expected) as [Permission, string[]][]) {
    it(`${permission}: only ${allowed.join(", ")}`, () => {
      for (const role of STAFF_ROLES) expect(can(role, permission)).toBe(allowed.includes(role));
    });
  }
  it("gives nothing to a missing or unknown role", () => {
    for (const p of Object.keys(expected) as Permission[]) {
      expect(can(null, p)).toBe(false);
      expect(can(undefined, p)).toBe(false);
      expect(can("superuser" as never, p)).toBe(false);
    }
    expect(isRole("officer")).toBe(true);
    expect(isRole("Officer")).toBe(false);
  });
  it("gives Neon Auth's admin flag only to app admins", () => {
    expect(neonAuthRoleFor("admin")).toBe("admin");
    expect(neonAuthRoleFor("officer")).toBe("user");
    expect(neonAuthRoleFor("director")).toBe("user");
  });
});

describe("resolveRole", () => {
  it("uses the user_roles row when there is one", () => {
    expect(resolveRole("director", "admin")).toBe("director");
    expect(resolveRole("officer", null)).toBe("officer");
  });
  it("treats an unknown stored role as no role", () => {
    expect(resolveRole("boss", "admin")).toBeNull();
  });
  it("without a row, only a Neon Console admin gets in (first-admin set-up)", () => {
    expect(resolveRole(null, "admin")).toBe("admin");
    expect(resolveRole(undefined, "user")).toBeNull();
    expect(resolveRole(null, null)).toBeNull();
  });
});

describe("browser access to /api/auth", () => {
  it("allows only reading the session and signing out", () => {
    expect(isAllowedAuthPath(["get-session"])).toBe(true);
    expect(isAllowedAuthPath(["sign-out"])).toBe(true);
  });
  it("blocks sign-in, sign-up, admin and account deletion", () => {
    for (const p of [["sign-in", "email"], ["sign-up", "email"], ["admin", "create-user"], ["admin", "set-role"], ["delete-user"], ["update-user"], [], ["get-session", "x"]]) {
      expect(isAllowedAuthPath(p)).toBe(false);
    }
  });
});

describe("sign-in rate limit", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  const now = new Date("2026-12-04T08:00:00Z");
  const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);
  const key: { emailHash: string; ip: string | null } = { emailHash: hashEmail("Officer@Example.com "), ip: "203.0.113.5" };
  /** n failed attempts, as the sign-in action leaves them. */
  const fail = async (k: typeof key, n: number, at: Date) => {
    for (let i = 0; i < n; i++) await beginSignInAttempt(db, k, at);
  };
  beforeEach(async () => {
    db = await freshDb();
  });

  it("hashes the email after trimming and lower-casing, and never stores it in clear", async () => {
    expect(hashEmail("officer@example.com")).toBe(key.emailHash);
    expect(key.emailHash).toMatch(/^[0-9a-f]{64}$/);
    await beginSignInAttempt(db, key, now);
    expect(JSON.stringify(await db.select().from(signInAttempts))).not.toContain("example.com");
  });
  it("trusts address headers only on Vercel, preferring Vercel's own header", () => {
    const h = new Headers({ "x-vercel-forwarded-for": "198.51.100.9", "x-forwarded-for": "198.51.100.8, 10.0.0.1" });
    expect(clientIp(h, true)).toBe("198.51.100.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.8, 10.0.0.1" }), true)).toBe("198.51.100.8");
    expect(clientIp(h, false)).toBeNull();
    expect(clientIp(new Headers(), true)).toBeNull();
  });
  it("decides on each of the three limits (counts include the current attempt)", () => {
    const ok = { emailAndIp: MAX_FAILURES_PER_EMAIL_AND_IP, ip: MAX_FAILURES_PER_IP, email: MAX_FAILURES_PER_EMAIL };
    expect(isLimited(ok)).toBe(false);
    expect(isLimited({ ...ok, emailAndIp: ok.emailAndIp + 1 })).toBe(true);
    expect(isLimited({ ...ok, ip: ok.ip + 1 })).toBe(true);
    expect(isLimited({ ...ok, email: ok.email + 1 })).toBe(true);
  });
  it("allows 5 tries for one email from one address, then blocks the 6th", async () => {
    await fail(key, MAX_FAILURES_PER_EMAIL_AND_IP, minutesAgo(5));
    expect(await beginSignInAttempt(db, key, now)).toBeNull();
  });
  it("does not let one attacker lock a colleague out from another address", async () => {
    await fail(key, 10, minutesAgo(2));
    expect(await beginSignInAttempt(db, { ...key, ip: "192.0.2.44" }, now)).not.toBeNull();
  });
  it("counts parallel attempts against each other (written before Neon Auth is asked)", async () => {
    const results = await Promise.all(Array.from({ length: 8 }, () => beginSignInAttempt(db, key, now)));
    expect(results.filter((r) => r !== null).length).toBeLessThanOrEqual(MAX_FAILURES_PER_EMAIL_AND_IP);
  });
  it("does not count successful sign-ins or failures older than the window", async () => {
    for (let i = 0; i < 10; i++) {
      const id = await beginSignInAttempt(db, key, minutesAgo(1));
      if (id !== null) await markSignInSucceeded(db, id);
    }
    await fail(key, 10, minutesAgo(16));
    expect(await beginSignInAttempt(db, key, now)).not.toBeNull();
  });
  it("blocks one address after 20 failures across many emails", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) {
      await beginSignInAttempt(db, { emailHash: hashEmail(`guess${i}@example.com`), ip: key.ip }, minutesAgo(2));
    }
    expect(await beginSignInAttempt(db, { emailHash: hashEmail("new@example.com"), ip: key.ip }, now)).toBeNull();
  });
  it("caps guessing one email from many addresses at 50", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL; i++) {
      await beginSignInAttempt(db, { ...key, ip: `192.0.2.${i}` }, minutesAgo(3));
    }
    expect(await beginSignInAttempt(db, { ...key, ip: "198.51.100.200" }, now)).toBeNull();
  });
  it("with no known address, falls back to 5 per email", async () => {
    const noIp = { ...key, ip: null };
    await fail(noIp, MAX_FAILURES_PER_EMAIL_AND_IP, minutesAgo(1));
    expect(await beginSignInAttempt(db, noIp, now)).toBeNull();
  });
  it("deletes attempt rows older than a day", async () => {
    await beginSignInAttempt(db, key, new Date(now.getTime() - 25 * 3_600_000));
    await beginSignInAttempt(db, key, now);
    expect(await db.select().from(signInAttempts)).toHaveLength(1);
  });
});

describe("staff accounts and roles in the database", () => {
  let db: Awaited<ReturnType<typeof freshDb>>;
  beforeEach(async () => {
    db = await freshDb();
    // Minimal stand-in for the neon_auth.user table that Neon Auth creates.
    await db.execute(sql`CREATE SCHEMA neon_auth`);
    await db.execute(sql`CREATE TABLE neon_auth."user" (id uuid PRIMARY KEY, name text, email text NOT NULL, role text, banned boolean, "createdAt" timestamptz NOT NULL DEFAULT now())`);
    await db.execute(sql`INSERT INTO neon_auth."user" (id, name, email, role, banned, "createdAt") VALUES
      ('00000000-0000-0000-0000-000000000001', 'Admin One', 'admin@example.com', 'admin', false, '2026-12-01'),
      ('00000000-0000-0000-0000-000000000002', 'Officer Two', 'officer@example.com', 'user', true, '2026-12-02'),
      ('00000000-0000-0000-0000-000000000003', 'New Person', 'new@example.com', 'user', null, '2026-12-03')`);
  });

  it("lists accounts with their app role, including ones with no role yet", async () => {
    await upsertRole(db, "00000000-0000-0000-0000-000000000001", "admin", "seed");
    await upsertRole(db, "00000000-0000-0000-0000-000000000002", "officer", "00000000-0000-0000-0000-000000000001");
    const list = await listStaffAccounts(db);
    expect(list.map((a) => [a.email, a.role, a.disabled])).toEqual([
      ["admin@example.com", "admin", false],
      ["officer@example.com", "officer", true],
      ["new@example.com", null, false],
    ]);
  });
  it("replaces a role instead of adding a second one", async () => {
    const id = "00000000-0000-0000-0000-000000000003";
    await upsertRole(db, id, "officer", "a");
    await upsertRole(db, id, "director", "b");
    const rows = await db.select().from(userRoles);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ role: "director", updatedBy: "b" });
  });
  it("reads one account's live role and disabled flag", async () => {
    await upsertRole(db, "00000000-0000-0000-0000-000000000002", "officer", "a");
    expect(await getAccountAccess(db, "00000000-0000-0000-0000-000000000002")).toEqual({ role: "officer", authRole: "user", disabled: true });
    expect(await getAccountAccess(db, "00000000-0000-0000-0000-000000000003")).toEqual({ role: null, authRole: "user", disabled: false });
    expect(await getAccountAccess(db, "00000000-0000-0000-0000-000000000009")).toBeNull();
    expect(await getAccountAccess(db, "not-a-uuid")).toBeNull();
  });
  it("counts enabled admins, including a Neon Console admin without a row", async () => {
    expect(await countActiveAdmins(db)).toBe(1);
    await upsertRole(db, "00000000-0000-0000-0000-000000000001", "director", "a");
    expect(await countActiveAdmins(db)).toBe(0);
    await upsertRole(db, "00000000-0000-0000-0000-000000000003", "admin", "a");
    await upsertRole(db, "00000000-0000-0000-0000-000000000002", "admin", "a"); // disabled, so not counted
    expect(await countActiveAdmins(db)).toBe(1);
  });
  it("rejects a role outside officer, director and admin", async () => {
    await expect(db.execute(sql`INSERT INTO user_roles (user_id, role) VALUES ('x', 'superuser')`)).rejects.toThrow();
  });
});
