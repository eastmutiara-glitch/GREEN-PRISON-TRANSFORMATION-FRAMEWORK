// Ticket 15: roles, the sign-in rate limit, account listing and the server-side checks on every
// route and admin action. Database parts run on in-memory Postgres (PGlite) built from the migrations.
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { signInAttempts, userRoles } from "@/db/schema";
import { listStaffAccounts, upsertRole } from "@/lib/auth/accounts";
import { isAllowedAuthPath } from "@/lib/auth/paths";
import {
  clientIp,
  hashEmail,
  isLimited,
  MAX_FAILURES_PER_EMAIL,
  MAX_FAILURES_PER_IP,
  recordSignInAttempt,
  signInAllowed,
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
  const key = { emailHash: hashEmail("Officer@Example.com "), ip: "203.0.113.5" };
  beforeEach(async () => {
    db = await freshDb();
  });

  it("hashes the email after trimming and lower-casing, and never stores it in clear", async () => {
    expect(hashEmail("officer@example.com")).toBe(key.emailHash);
    expect(key.emailHash).toMatch(/^[0-9a-f]{64}$/);
    await recordSignInAttempt(db, { ...key, succeeded: false }, now);
    const rows = await db.select().from(signInAttempts);
    expect(JSON.stringify(rows)).not.toContain("example.com");
  });
  it("reads the client address from Vercel's headers", () => {
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.7" }))).toBe("198.51.100.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.8, 10.0.0.1" }))).toBe("198.51.100.8");
    expect(clientIp(new Headers())).toBeNull();
  });
  it("decides on failures per email and per address", () => {
    expect(isLimited(MAX_FAILURES_PER_EMAIL - 1, 0)).toBe(false);
    expect(isLimited(MAX_FAILURES_PER_EMAIL, 0)).toBe(true);
    expect(isLimited(0, MAX_FAILURES_PER_IP)).toBe(true);
  });
  it("blocks an email after 5 failures in 15 minutes, but not other emails", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_EMAIL - 1; i++) await recordSignInAttempt(db, { ...key, succeeded: false }, minutesAgo(5));
    expect(await signInAllowed(db, key, now)).toBe(true);
    await recordSignInAttempt(db, { ...key, succeeded: false }, minutesAgo(1));
    expect(await signInAllowed(db, key, now)).toBe(false);
    expect(await signInAllowed(db, { emailHash: hashEmail("other@example.com"), ip: "192.0.2.1" }, now)).toBe(true);
  });
  it("does not count successful sign-ins or failures older than the window", async () => {
    for (let i = 0; i < 10; i++) await recordSignInAttempt(db, { ...key, succeeded: true }, minutesAgo(1));
    for (let i = 0; i < 10; i++) await recordSignInAttempt(db, { ...key, succeeded: false }, minutesAgo(16));
    expect(await signInAllowed(db, key, now)).toBe(true);
  });
  it("blocks one address after 20 failures across many emails", async () => {
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) {
      await recordSignInAttempt(db, { emailHash: hashEmail(`guess${i}@example.com`), ip: key.ip, succeeded: false }, minutesAgo(2));
    }
    expect(await signInAllowed(db, { emailHash: hashEmail("new@example.com"), ip: key.ip }, now)).toBe(false);
    expect(await signInAllowed(db, { emailHash: hashEmail("new@example.com"), ip: null }, now)).toBe(true);
  });
  it("deletes attempt rows older than a day", async () => {
    await recordSignInAttempt(db, { ...key, succeeded: false }, new Date(now.getTime() - 25 * 3_600_000));
    await recordSignInAttempt(db, { ...key, succeeded: false }, now);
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
  it("rejects a role outside officer, director and admin", async () => {
    await expect(db.execute(sql`INSERT INTO user_roles (user_id, role) VALUES ('x', 'superuser')`)).rejects.toThrow();
  });
});
