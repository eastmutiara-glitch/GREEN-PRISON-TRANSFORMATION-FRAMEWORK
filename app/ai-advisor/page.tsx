"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { LoadingBlock } from "@/components/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { DEFAULT_EMISSIONS_FACTOR_T_PER_T } from "@/lib/assumptions";
import { aggregateForAI } from "@/lib/calculations";
import { fingerprint } from "@/lib/fingerprint";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { PRESET_QUESTIONS } from "@/lib/insights-schema";
import { ruleBasedInsights } from "@/lib/rule-based-insights";
import { useStore } from "@/lib/store";
import type { PresetQuestionId, SavedInsight } from "@/lib/types";
import { insightSchema } from "@/lib/validation";

type Status = "idle" | "loading" | "error" | "unavailable";

export default function AdvisorPage() {
  const { ready, records, lastInsight, setInsight } = useStore();
  const [question, setQuestion] = useState<PresetQuestionId | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errorText, setErrorText] = useState("");
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/insights", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { live: false }))
      .then((d: { live?: boolean }) => !cancelled && setLive(d.live === true))
      .catch(() => !cancelled && setLive(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const metrics = aggregateForAI(records, DEFAULT_EMISSIONS_FACTOR_T_PER_T);
  const fp = fingerprint(records);
  const stale = lastInsight !== null && lastInsight.dataFingerprint !== fp;

  function save(source: SavedInsight["source"], insight: { findings: string[]; recommendations: string[]; limitations: string[] }) {
    setInsight({
      ...insight,
      source,
      createdAt: new Date().toISOString(),
      dataFingerprint: fp,
      question,
      periodFrom: metrics?.periodFrom ?? null,
      periodTo: metrics?.periodTo ?? null,
    });
  }

  function showExample() {
    if (!metrics) return;
    save("rule-based-example", ruleBasedInsights(metrics, question));
    setStatus("idle");
  }

  async function generate() {
    if (!metrics) return;
    setStatus("loading");
    try {
      const res = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, metrics }),
      });
      const body = await res.json().catch(() => ({}));
      if (res.status === 503) {
        setLive(false);
        setStatus("unavailable");
        return;
      }
      if (!res.ok) {
        setErrorText(typeof body.message === "string" ? body.message : "Something went wrong. Please try again.");
        setStatus("error");
        return;
      }
      const checked = insightSchema.safeParse(body.insight);
      if (!checked.success) {
        setErrorText("The AI service returned an unexpected answer. Please try again.");
        setStatus("error");
        return;
      }
      save("live-ai", checked.data);
      setStatus("idle");
    } catch {
      setErrorText("Could not reach the server. Check your connection and try again.");
      setStatus("error");
    }
  }

  const header = (
    <PageHeader
      title="AI Sustainability Advisor"
      description="Plain-language findings from the recorded figures. The KPIs are calculated by the app, not by the AI."
    />
  );
  if (!ready) return (<>{header}<LoadingBlock /></>);

  const periodText = metrics
    ? `${fmtDate(metrics.periodFrom)} to ${fmtDate(metrics.periodTo)} · ${metrics.recordCount} records`
    : "No records";

  return (
    <>
      {header}
      <Card className="mb-3">
        <CardTitle>Ask about the data</CardTitle>
        <CardDescription>Uses all Penjara Kajang records in this browser: {periodText}. Only summary figures are sent, never daily rows.</CardDescription>
        <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Optional question">
          {(Object.keys(PRESET_QUESTIONS) as PresetQuestionId[]).map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={question === q}
              onClick={() => setQuestion(question === q ? null : q)}
              className="min-h-11 rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-gold aria-pressed:border-emerald aria-pressed:bg-emerald-light"
            >
              {PRESET_QUESTIONS[q]}
            </button>
          ))}
        </div>
        {!metrics ? (
          <p className="text-muted">Add at least one record in Data Entry to generate insights.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {live === false ? (
              <>
                <Button onClick={showExample}>Show example insights</Button>
                <span className="text-sm text-muted">
                  Live AI is switched off on this site to control cost and misuse. Live AI is used only in supervised
                  demonstrations. The rule-based example is built from fixed rules, not by AI.
                </span>
              </>
            ) : (
              <>
                <Button onClick={generate} disabled={status === "loading" || live === null}>
                  {status === "loading" ? "Generating…" : "Generate insights"}
                </Button>
                <Button variant="ghost" onClick={showExample}>Show rule-based example</Button>
              </>
            )}
          </div>
        )}
      </Card>

      {status === "loading" && (
        <Card aria-busy="true" className="mb-3">
          <CardTitle>Generating insights…</CardTitle>
          <CardDescription>This usually takes under 20 seconds.</CardDescription>
          <div className="space-y-2" aria-hidden>
            {[70, 100, 85, 60].map((w) => (
              <div key={w} className="h-3.5 animate-pulse rounded bg-slate-200" style={{ width: `${w}%` }} />
            ))}
          </div>
        </Card>
      )}
      {status === "error" && (
        <Card role="alert" className="mb-3 border-red-200">
          <CardTitle className="text-danger">Insights could not be generated</CardTitle>
          <p className="my-2">{errorText} Nothing was saved.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={generate}>Try again</Button>
            <Button variant="outline" onClick={showExample}>Show rule-based example</Button>
          </div>
        </Card>
      )}
      {status === "unavailable" && (
        <Card role="status" className="mb-3">
          <CardTitle>Live AI is not enabled here</CardTitle>
          <p className="my-2">You can view a rule-based example instead. It is built from fixed rules, not by an AI model.</p>
          <Button onClick={showExample}>Show example insights</Button>
        </Card>
      )}

      {lastInsight && (
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{lastInsight.source === "live-ai" ? "Insights" : "Example insights"}</CardTitle>
            <Badge variant={lastInsight.source === "live-ai" ? "live" : "example"}>
              {lastInsight.source === "live-ai" ? "Live AI" : "Rule-based example · not AI"}
            </Badge>
          </div>
          <CardDescription>
            Generated {fmtDateTime(lastInsight.createdAt)}
            {lastInsight.periodFrom && lastInsight.periodTo
              ? ` · Based on all records, ${fmtDate(lastInsight.periodFrom)} to ${fmtDate(lastInsight.periodTo)}`
              : ""}
            {lastInsight.question ? ` · Question: ${PRESET_QUESTIONS[lastInsight.question]}` : ""}
          </CardDescription>
          {stale && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
              <strong>Out of date.</strong> Records changed after this was generated. Generate again to use the current data.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                ["Key findings", lastInsight.findings],
                ["Recommendations", lastInsight.recommendations],
                ["Limitations", lastInsight.limitations],
              ] as const
            ).map(([title, items]) => (
              <section key={title}>
                <h3 className="font-display text-base font-bold text-navy">{title}</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {items.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
                {title === "Recommendations" && (
                  <p className="mt-2 text-[13px] text-muted">
                    All recommendations need officer review for food safety and security. Nutritionally required portions must not be cut.
                  </p>
                )}
              </section>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
