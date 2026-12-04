// Forgot-password and set-password actions: same answer for any email, rate-limited, token checked.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const state = vi.hoisted(() => ({
  calls: [] as { name: string; input: Record<string, unknown> }[],
  limited: false,
  resetError: null as null | { code?: string; status?: number },
  requestError: null as null | { code?: string; status?: number },
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "greenprison-ai.vercel.app", "x-forwarded-proto": "https" }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  },
}));
vi.mock("@/db/client", () => ({ getDb: () => ({}) }));
vi.mock("@/lib/auth/rate-limit", async (orig) => ({
  ...(await orig<typeof import("@/lib/auth/rate-limit")>()),
  beginSignInAttempt: vi.fn(async () => (state.limited ? null : 1)),
  markSignInSucceeded: vi.fn(async () => state.calls.push({ name: "markSucceeded", input: {} })),
}));
vi.mock("@/lib/auth/server", () => ({
  authConfigured: () => true,
  getAuth: () => ({
    requestPasswordReset: async (input: Record<string, unknown>) => {
      state.calls.push({ name: "requestPasswordReset", input });
      return { data: {}, error: state.requestError };
    },
    resetPassword: async (input: Record<string, unknown>) => {
      state.calls.push({ name: "resetPassword", input });
      return { data: {}, error: state.resetError };
    },
  }),
}));

const { requestResetAction } = await import("@/app/forgot-password/actions");
const { resetPasswordAction } = await import("@/app/reset-password/actions");

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

beforeEach(() => {
  // As on the production deployment: the link's address comes from Vercel's settings.
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "greenprison-ai.vercel.app");
  state.calls = [];
  state.limited = false;
  state.resetError = null;
  state.requestError = null;
});

describe("forgot password", () => {
  it("asks Neon Auth to email a link back to this site's set-password page", async () => {
    const r = await requestResetAction(null, fd({ email: " Staff@Example.com " }));
    expect(r).toEqual({ sent: true });
    expect(state.calls).toEqual([
      {
        name: "requestPasswordReset",
        input: { email: "staff@example.com", redirectTo: "https://greenprison-ai.vercel.app/reset-password" },
      },
    ]);
  });
  it("rejects a malformed email without calling Neon Auth", async () => {
    expect(await requestResetAction(null, fd({ email: "nope" }))).toHaveProperty("error");
    expect(state.calls).toEqual([]);
  });
  it("stops when over the rate limit", async () => {
    state.limited = true;
    const r = await requestResetAction(null, fd({ email: "staff@example.com" }));
    expect(r && "error" in r && r.error).toMatch(/Too many/);
    expect(state.calls).toEqual([]);
  });
});

describe("reset link address", () => {
  it("ignores forged Host headers on Vercel and accepts only localhost off Vercel", async () => {
    const { requestOrigin } = await import("@/lib/auth/origin");
    const forged = new Headers({ host: "evil.example", "x-forwarded-host": "evil.example" });
    expect(requestOrigin(forged, { VERCEL_ENV: "production", VERCEL_PROJECT_PRODUCTION_URL: "greenprison-ai.vercel.app" } as never)).toBe("https://greenprison-ai.vercel.app");
    expect(requestOrigin(forged, { VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "greenprison-ai-git-x.vercel.app" } as never)).toBe("https://greenprison-ai-git-x.vercel.app");
    expect(requestOrigin(forged, {} as never)).toBeNull();
    expect(requestOrigin(new Headers({ host: "localhost:3000" }), {} as never)).toBe("http://localhost:3000");
  });
});

describe("set password from the emailed link", () => {
  const good = { token: "tok_1234567890", password: "a-long-password-1", confirm: "a-long-password-1" };

  it("saves the password, counts it as a success and sends the user to sign-in", async () => {
    await expect(resetPasswordAction(null, fd(good))).rejects.toMatchObject({ url: "/sign-in?password=set" });
    expect(state.calls.map((c) => c.name)).toEqual(["resetPassword", "markSucceeded"]);
    expect(state.calls[0].input).toEqual({ newPassword: good.password, token: good.token });
  });
  it("needs 12+ characters and a matching second copy", async () => {
    expect(await resetPasswordAction(null, fd({ ...good, password: "short", confirm: "short" }))).toHaveProperty("error");
    expect(await resetPasswordAction(null, fd({ ...good, confirm: "different-password" }))).toHaveProperty("error");
    expect(state.calls).toEqual([]);
  });
  it("explains an expired or used link", async () => {
    state.resetError = { code: "INVALID_TOKEN", status: 400 };
    const r = await resetPasswordAction(null, fd(good));
    expect(r?.error).toMatch(/expired or was already used/);
    expect(state.calls.map((c) => c.name)).toEqual(["resetPassword"]);
  });
  it("stops when over the rate limit", async () => {
    state.limited = true;
    expect((await resetPasswordAction(null, fd(good)))?.error).toMatch(/Too many/);
    expect(state.calls).toEqual([]);
  });
});
