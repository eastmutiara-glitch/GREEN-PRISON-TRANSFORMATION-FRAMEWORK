import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { gatewayCaller, handleInsights, type Deps } from "@/lib/insights-server";
import { aggregateForAI } from "@/lib/calculations";
import { ruleBasedInsights } from "@/lib/rule-based-insights";
import demo from "@/data/demo.json";
import type { DailyRecord, Insight, SavedInsight } from "@/lib/types";

const metrics = aggregateForAI(demo.records as DailyRecord[], 1.2)!;
const on = { AI_LIVE_ENABLED: "true", AI_GATEWAY_TOKEN: "test-token" };
const post = (body: unknown) =>
  new Request("http://x/api/insights", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const good = { question: "priorities" };
const okModel = async () => JSON.stringify({ findings: ["a"], recommendations: ["b"], limitations: ["c"] });
const source = async () => ({ metrics, dataFingerprint: "fp" });
/** Dependencies with the shared records already aggregated on the server. */
const d = (extra: Partial<Deps> & { env: Deps["env"] }): Deps => ({ source, ...extra });

describe("POST /api/insights", () => {
  it("returns 503 when live AI is off or not configured", async () => {
    expect((await handleInsights(post(good), d({ env: {} }))).status).toBe(503);
    expect((await handleInsights(post(good), d({ env: { ...on, AI_LIVE_ENABLED: "false" } }))).status).toBe(503);
    expect((await handleInsights(post(good), d({ env: { ...on, AI_GATEWAY_TOKEN: "" } }))).status).toBe(503);
  });
  it("rejects bad JSON, wrong shapes, extra fields, figures from the browser and free text", async () => {
    const deps = d({ env: on, callModel: okModel });
    expect((await handleInsights(post("{nope"), deps)).status).toBe(400);
    expect((await handleInsights(post({ question: "tell me a joke" }), deps)).status).toBe(400);
    expect((await handleInsights(post({ ...good, extra: "x" }), deps)).status).toBe(400);
    // Since ticket 17 the server aggregates the shared records itself; browser figures are refused.
    expect((await handleInsights(post({ ...good, metrics }), deps)).status).toBe(400);
  });
  it("rejects oversized bodies", async () => {
    expect((await handleInsights(post("x".repeat(20_000)), d({ env: on, callModel: okModel }))).status).toBe(400);
  });
  it("rejects an oversized streamed body with no content-length", async () => {
    const big = new TextEncoder().encode("x".repeat(20_000));
    const body = new ReadableStream({ start(c) { c.enqueue(big); c.close(); } });
    const req = new Request("http://x/api/insights", { method: "POST", body, duplex: "half" } as RequestInit);
    expect((await handleInsights(req, d({ env: on, callModel: okModel }))).status).toBe(400);
  });
  it("says so when there are no records yet, without using up an AI request", async () => {
    let taken = 0;
    const rateLimit = async () => (taken++, true);
    const res = await handleInsights(post(good), { env: on, callModel: okModel, source: async () => null, rateLimit });
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("NO_RECORDS");
    expect(taken).toBe(0);
  });
  it("trims an over-long but usable model answer instead of failing", async () => {
    const long = async () => JSON.stringify({ findings: Array(8).fill("f".repeat(700)), recommendations: ["b"], limitations: ["c"] });
    const res = await handleInsights(post(good), d({ env: on, callModel: long }));
    expect(res.status).toBe(200);
    const { insight } = await res.json();
    expect(insight.findings).toHaveLength(6);
    expect(insight.findings[0]).toHaveLength(600);
  });
  it("saves the checked answer with the server's own figures and returns the saved insight", async () => {
    const stored: unknown[] = [];
    const store = async (insight: Insight, src: { dataFingerprint: string }, question: unknown) => {
      stored.push({ insight, fp: src.dataFingerprint, question });
      return { ...insight, source: "live-ai", createdAt: "2026-12-04T00:00:00.000Z", dataFingerprint: src.dataFingerprint, question: null } as SavedInsight;
    };
    const res = await handleInsights(post(good), d({ env: on, callModel: okModel, store }));
    expect(res.status).toBe(200);
    expect((await res.json()).insight).toMatchObject({ findings: ["a"], source: "live-ai", dataFingerprint: "fp" });
    expect(stored).toEqual([{ insight: { findings: ["a"], recommendations: ["b"], limitations: ["c"] }, fp: "fp", question: "priorities" }]);
  });
  it("sends only server-aggregated metrics and the preset question to the model", async () => {
    let sent = "";
    await handleInsights(post(good), d({ env: on, callModel: async ({ user }) => ((sent = user), okModel()) }));
    expect(sent).toContain("What should management prioritise next?");
    expect(sent).toContain(`"recordCount":${metrics.recordCount}`);
    expect(sent).not.toContain("demo-2026-11-01");
  });
  it("returns 502 with a reference when the model output is unusable, and saves nothing", async () => {
    const log = vi.fn();
    const store = vi.fn();
    const res = await handleInsights(post(good), d({ env: on, callModel: async () => "not json", log, store }));
    expect(res.status).toBe(502);
    expect((await res.json()).ref).toMatch(/^[0-9A-F]{4}$/);
    expect(log).toHaveBeenCalled();
    expect(store).not.toHaveBeenCalled();
  });
  it("returns 502 without leaking details when the model call fails", async () => {
    const res = await handleInsights(
      post(good),
      d({ env: on, callModel: async () => { throw new Error("secret upstream detail"); }, log: () => {} }),
    );
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("secret upstream detail");
  });
  it("returns 429 when the limit refuses, before calling the model", async () => {
    const callModel = vi.fn(okModel);
    const res = await handleInsights(post(good), d({ env: on, callModel, rateLimit: async () => false }));
    expect(res.status).toBe(429);
    expect(callModel).not.toHaveBeenCalled();
  });
  it("returns 500 without details when the database fails", async () => {
    const res = await handleInsights(
      post(good),
      d({ env: on, callModel: okModel, rateLimit: async () => { throw new Error("db password in message"); }, log: () => {} }),
    );
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain("password");
  });
});

describe("gateway caller", () => {
  it("sends the request to Vercel AI Gateway with the token, model and room for reasoning", async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({ id: "r", object: "response", output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: "{}", annotations: [] }] }] }),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      expect(await gatewayCaller(on)({ system: "s", user: "u" })).toBe("{}");
    } finally {
      vi.unstubAllGlobals();
    }
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(String(url)).toBe("https://ai-gateway.vercel.sh/v1/responses");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer test-token");
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ model: "openai/gpt-6-luna", reasoning: { effort: "low" }, max_output_tokens: 3000 });
    expect(body.text.format).toMatchObject({ type: "json_schema", strict: true });
  });
});

describe("helpers", () => {
  it("rule-based example is grounded in the metrics and says it is not AI", () => {
    const r = ruleBasedInsights(metrics, "priorities");
    expect(r.findings[0]).toMatch(/Vegetable preparation/);
    expect(r.limitations[0]).toMatch(/not by an AI model/);
  });
});
