// Ticket 15: every route and admin action checks the session and role on the server.
// The session is faked here; the real checks run unchanged.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AccessResult } from "@/lib/auth/staff";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  access: null as unknown as AccessResult,
  calls: [] as string[],
  target: { role: "officer", authRole: "user", disabled: false } as { role: string | null; authRole: string | null; disabled: boolean } | null,
  admins: 2,
  failRoleSave: false,
}));

vi.mock("@/lib/auth/staff", () => ({ checkAccess: vi.fn(async () => state.access) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db/client", () => ({ getDb: () => ({}) }));
vi.mock("@/lib/auth/accounts", () => ({
  upsertRole: vi.fn(async () => {
    if (state.failRoleSave) throw new Error("db down");
    state.calls.push("upsertRole");
  }),
  getAccountAccess: vi.fn(async () => state.target),
  countActiveAdmins: vi.fn(async () => state.admins),
}));
vi.mock("@/lib/auth/server", () => {
  const ok = (name: string, data: unknown = {}) => async (input: Record<string, unknown>) => (
    state.calls.push(input?.role ? `${name}:${input.role}` : name), { data, error: null }
  );
  return {
    getAdminApi: () => ({
      createUser: ok("createUser", { user: { id: "new-user" } }),
      setRole: ok("setRole"),
      banUser: ok("banUser"),
      unbanUser: ok("unbanUser"),
      setUserPassword: ok("setUserPassword"),
      revokeUserSessions: ok("revokeUserSessions"),
      removeUser: ok("removeUser"),
    }),
  };
});

const { GET, POST } = await import("@/app/api/insights/route");
const actions = await import("@/app/(staff)/admin/users/actions");

const staff = (role: "officer" | "director" | "admin"): AccessResult => ({
  ok: true,
  staff: { userId: `${role}-id`, name: role, email: `${role}@example.com`, role },
});
const signedOut: AccessResult = { ok: false, reason: "signed-out" };
const forbidden: AccessResult = { ok: false, reason: "forbidden" };
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => {
  state.calls = [];
  state.target = { role: "officer", authRole: "user", disabled: false };
  state.admins = 2;
  state.failRoleSave = false;
  process.env.AI_LIVE_ENABLED = "false";
});

describe("/api/insights", () => {
  it("returns 401 when signed out, for GET and POST", async () => {
    state.access = signedOut;
    expect((await GET(new Request("http://x/api/insights"))).status).toBe(401);
    expect((await POST(new Request("http://x/api/insights", { method: "POST", body: "{}" }))).status).toBe(401);
  });
  it("returns 403 for an account with no role", async () => {
    state.access = { ok: false, reason: "no-role" };
    expect((await GET(new Request("http://x/api/insights"))).status).toBe(403);
  });
  it("lets every staff role through to the normal checks", async () => {
    for (const role of ["officer", "director", "admin"] as const) {
      state.access = staff(role);
      expect((await GET(new Request("http://x/api/insights"))).status).toBe(200);
      // Live AI is off, so the normal pipeline answers 503.
      expect((await POST(new Request("http://x/api/insights", { method: "POST", body: "{}" }))).status).toBe(503);
    }
  });
});

describe("staff account actions", () => {
  const create = fd({ name: "New Officer", email: "New@Example.com", password: "a-long-password-1", role: "officer" });
  const all = [
    () => actions.createStaffAction(null, create),
    () => actions.setRoleAction(null, fd({ userId: "u1", role: "director" })),
    () => actions.setDisabledAction(null, fd({ userId: "u1", disabled: "true" })),
    () => actions.setPasswordAction(null, fd({ userId: "u1", password: "another-long-password" })),
  ];

  it("refuse signed-out users and non-admins without touching any account", async () => {
    for (const access of [signedOut, forbidden]) {
      state.access = access;
      for (const run of all) expect((await run())?.ok).toBe(false);
    }
    expect(state.calls).toEqual([]);
  });
  it("let an admin create an account, saving the app role", async () => {
    state.access = staff("admin");
    const res = await actions.createStaffAction(null, create);
    expect(res?.ok).toBe(true);
    expect(state.calls).toEqual(["createUser:user", "upsertRole"]);
  });
  it("give Neon's admin flag only after the admin app role is saved", async () => {
    state.access = staff("admin");
    const res = await actions.createStaffAction(null, fd({ name: "A", email: "a@example.com", password: "a-long-password-1", role: "admin" }));
    expect(res?.ok).toBe(true);
    expect(state.calls).toEqual(["createUser:user", "upsertRole", "setRole:admin"]);
  });
  it("remove a new account again if its role cannot be saved", async () => {
    state.access = staff("admin");
    state.failRoleSave = true;
    const res = await actions.createStaffAction(null, create);
    expect(res?.ok).toBe(false);
    expect(state.calls).toEqual(["createUser:user", "removeUser"]);
  });
  it("change a role: app role first, then Neon's flag", async () => {
    state.access = staff("admin");
    expect((await actions.setRoleAction(null, fd({ userId: "u1", role: "admin" })))?.ok).toBe(true);
    expect(state.calls).toEqual(["upsertRole", "setRole:admin"]);
  });
  it("refuse to change the role of an account that does not exist", async () => {
    state.access = staff("admin");
    state.target = null;
    expect((await actions.setRoleAction(null, fd({ userId: "ghost", role: "officer" })))?.ok).toBe(false);
    expect(state.calls).toEqual([]);
  });
  it("never demote or disable the last admin", async () => {
    state.access = staff("admin");
    state.target = { role: "admin", authRole: "admin", disabled: false };
    state.admins = 1;
    expect((await actions.setRoleAction(null, fd({ userId: "other-admin", role: "officer" })))?.message).toMatch(/last admin/);
    expect((await actions.setDisabledAction(null, fd({ userId: "other-admin", disabled: "true" })))?.message).toMatch(/last admin/);
    expect(state.calls).toEqual([]);
  });
  it("set a password and sign the user out elsewhere", async () => {
    state.access = staff("admin");
    expect((await actions.setPasswordAction(null, fd({ userId: "u1", password: "another-long-password" })))?.ok).toBe(true);
    expect(state.calls).toEqual(["setUserPassword", "revokeUserSessions"]);
  });
  it("validate input before calling Neon Auth", async () => {
    state.access = staff("admin");
    const short = await actions.createStaffAction(null, fd({ name: "A", email: "a@example.com", password: "short", role: "officer" }));
    expect(short).toMatchObject({ ok: false, message: expect.stringMatching(/12 characters/) });
    const badRole = await actions.setRoleAction(null, fd({ userId: "u1", role: "superuser" }));
    expect(badRole?.ok).toBe(false);
    expect(state.calls).toEqual([]);
  });
  it("stop an admin removing their own admin role or disabling themselves", async () => {
    state.access = staff("admin");
    expect((await actions.setRoleAction(null, fd({ userId: "admin-id", role: "officer" })))?.ok).toBe(false);
    expect((await actions.setDisabledAction(null, fd({ userId: "admin-id", disabled: "true" })))?.ok).toBe(false);
    expect(state.calls).toEqual([]);
  });
  it("sign a disabled user out everywhere", async () => {
    state.access = staff("admin");
    await actions.setDisabledAction(null, fd({ userId: "u1", disabled: "true" }));
    expect(state.calls).toEqual(["banUser", "revokeUserSessions"]);
  });
});
