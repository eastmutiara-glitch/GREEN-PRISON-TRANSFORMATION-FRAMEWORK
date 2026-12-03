import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { handleInsights, makeInstanceLimiter } from "@/lib/insights-server";
import { aggregateForAI } from "@/lib/calculations";
import { ruleBasedInsights } from "@/lib/rule-based-insights";
import demo from "@/data/demo.json";
import type { DailyRecord } from "@/lib/types";

const metrics = aggregateForAI(demo.records as DailyRecord[], 1.2)!;
const on = { AI_LIVE_ENABLED: "true", OPENAI_API_KEY: "test-key", OPENAI_MODEL: "test-model" };
const post = (body: unknown) =>
  new Request("http://x/api/insights", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) });
const good = { question: "priorities", metrics };
const okModel = async () => JSON.stringify({ findings: ["a"], recommendations: ["b"], limitations: ["c"] });

describe("POST /api/insights", () => {
  it("returns 503 when live AI is off or not configured", async () => {
    expect((await handleInsights(post(good), { env: {} })).status).toBe(503);
    expect((await handleInsights(post(good), { env: { ...on, AI_LIVE_ENABLED: "false" } })).status).toBe(503);
    expect((await handleInsights(post(good), { env: { ...on, OPENAI_API_KEY: "" } })).status).toBe(503);
  });
  it("rejects bad JSON, wrong shapes, extra fields and free text", async () => {
    const deps = { env: on, callModel: okModel };
    expect((await handleInsights(post("{nope"), deps)).status).toBe(400);
    expect((await handleInsights(post({ question: "tell me a joke", metrics }), deps)).status).toBe(400);
    expect((await handleInsights(post({ ...good, extra: "x" }), deps)).status).toBe(400);
    expect((await handleInsights(post({ ...good, metrics: { ...metrics, recordCount: -1 } }), deps)).status).toBe(400);
  });
  it("rejects oversized bodies", async () => {
    const res = await handleInsights(post("x".repeat(20_000)), { env: on, callModel: okModel });
    expect(res.status).toBe(400);
  });
  it("rejects an oversized streamed body with no content-length", async () => {
    const big = new TextEncoder().encode("x".repeat(20_000));
    const body = new ReadableStream({ start(c) { c.enqueue(big); c.close(); } });
    const req = new Request("http://x/api/insights", { method: "POST", body, duplex: "half" } as RequestInit);
    expect((await handleInsights(req, { env: on, callModel: okModel })).status).toBe(400);
  });
  it("trims an over-long but usable model answer instead of failing", async () => {
    const long = async () => JSON.stringify({ findings: Array(8).fill("f".repeat(700)), recommendations: ["b"], limitations: ["c"] });
    const res = await handleInsights(post(good), { env: on, callModel: long });
    expect(res.status).toBe(200);
    const { insight } = await res.json();
    expect(insight.findings).toHaveLength(6);
    expect(insight.findings[0]).toHaveLength(600);
  });
  it("returns a validated insight", async () => {
    const res = await handleInsights(post(good), { env: on, callModel: okModel });
    expect(res.status).toBe(200);
    expect((await res.json()).insight.findings).toEqual(["a"]);
  });
  it("sends only aggregated metrics and the preset question to the model", async () => {
    let sent = "";
    await handleInsights(post(good), { env: on, callModel: async ({ user }) => ((sent = user), okModel()) });
    expect(sent).toContain("What should management prioritise next?");
    expect(sent).not.toContain("demo-2026-11-01");
  });
  it("returns 502 with a reference when the model output is unusable", async () => {
    const log = vi.fn();
    const res = await handleInsights(post(good), { env: on, callModel: async () => "not json", log });
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.ref).toMatch(/^[0-9A-F]{4}$/);
    expect(log).toHaveBeenCalled();
  });
  it("returns 502 without leaking details when the model call fails", async () => {
    const res = await handleInsights(post(good), {
      env: on,
      callModel: async () => { throw new Error("secret upstream detail"); },
      log: () => {},
    });
    expect(res.status).toBe(502);
    expect(JSON.stringify(await res.json())).not.toContain("secret upstream detail");
  });
  it("returns 429 when the limiter refuses", async () => {
    const res = await handleInsights(post(good), { env: on, callModel: okModel, rateLimit: () => false });
    expect(res.status).toBe(429);
  });
});

describe("helpers", () => {
  it("instance limiter allows N per minute", () => {
    const l = makeInstanceLimiter(2);
    expect([l("a"), l("a"), l("a"), l("b")]).toEqual([true, true, false, true]);
  });
  it("rule-based example is grounded in the metrics and says it is not AI", () => {
    const r = ruleBasedInsights(metrics, "priorities");
    expect(r.findings[0]).toMatch(/Vegetable preparation/);
    expect(r.limitations[0]).toMatch(/not by an AI model/);
  });
});
