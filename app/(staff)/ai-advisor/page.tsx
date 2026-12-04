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
import { useI18n } from "@/lib/i18n/client";
import { translateKnown } from "@/lib/i18n/messages";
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
  const { t, lang } = useI18n();
  const a = t.advisor;
  const day = (iso: string) => fmtDate(iso, true, lang);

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
      lang: source === "live-ai" ? "en" : lang,
    });
  }

  function showExample() {
    if (!metrics) return;
    save("rule-based-example", ruleBasedInsights(metrics, question, lang));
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
        setErrorText(typeof body.message === "string" ? translateKnown(body.message, lang) : a.errGeneric);
        setStatus("error");
        return;
      }
      const checked = insightSchema.safeParse(body.insight);
      if (!checked.success) {
        setErrorText(a.errBadAnswer);
        setStatus("error");
        return;
      }
      save("live-ai", checked.data);
      setStatus("idle");
    } catch {
      setErrorText(a.errNetwork);
      setStatus("error");
    }
  }

  const header = (
    <PageHeader title={a.title} description={a.description} />
  );
  if (!ready) return (<>{header}<LoadingBlock /></>);

  const periodText = metrics
    ? a.period(day(metrics.periodFrom), day(metrics.periodTo), metrics.recordCount)
    : a.noRecords;

  return (
    <>
      {header}
      <Card className="mb-3">
        <CardTitle>{a.askTitle}</CardTitle>
        <CardDescription>{a.askDescription(periodText)}</CardDescription>
        <div className="my-3 flex flex-wrap gap-2" role="group" aria-label={a.questionGroup}>
          {(Object.keys(a.questions) as PresetQuestionId[]).map((q) => (
            <button
              key={q}
              type="button"
              aria-pressed={question === q}
              onClick={() => setQuestion(question === q ? null : q)}
              className="min-h-11 rounded-full border border-line bg-white px-4 text-sm font-medium hover:bg-slate-50 focus-visible:outline-3 focus-visible:outline-gold aria-pressed:border-emerald aria-pressed:bg-emerald-light"
            >
              {a.questions[q]}
            </button>
          ))}
        </div>
        {!metrics ? (
          <p className="text-muted">{a.needRecord}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {live === false ? (
              <>
                <Button onClick={showExample}>{a.showExample}</Button>
                <span className="text-sm text-muted">{a.liveOff}</span>
              </>
            ) : (
              <>
                <Button onClick={generate} disabled={status === "loading" || live === null}>
                  {status === "loading" ? a.generating : a.generate}
                </Button>
                <Button variant="ghost" onClick={showExample}>{a.showRuleBased}</Button>
              </>
            )}
          </div>
        )}
      </Card>

      {status === "loading" && (
        <Card aria-busy="true" className="mb-3">
          <CardTitle>{a.loadingTitle}</CardTitle>
          <CardDescription>{a.loadingBody}</CardDescription>
          <div className="space-y-2" aria-hidden>
            {[70, 100, 85, 60].map((w) => (
              <div key={w} className="h-3.5 animate-pulse rounded bg-slate-200" style={{ width: `${w}%` }} />
            ))}
          </div>
        </Card>
      )}
      {status === "error" && (
        <Card role="alert" className="mb-3 border-red-200">
          <CardTitle className="text-danger">{a.errorTitle}</CardTitle>
          <p className="my-2">{errorText} {a.nothingSaved}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={generate}>{a.retry}</Button>
            <Button variant="outline" onClick={showExample}>{a.showRuleBased}</Button>
          </div>
        </Card>
      )}
      {status === "unavailable" && (
        <Card role="status" className="mb-3">
          <CardTitle>{a.unavailableTitle}</CardTitle>
          <p className="my-2">{a.unavailableBody}</p>
          <Button onClick={showExample}>{a.showExample}</Button>
        </Card>
      )}

      {lastInsight && (
        <Card>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle>{lastInsight.source === "live-ai" ? a.insights : a.exampleInsights}</CardTitle>
            <Badge variant={lastInsight.source === "live-ai" ? "live" : "example"}>
              {lastInsight.source === "live-ai" ? t.badges.liveAi : t.badges.ruleBased}
            </Badge>
          </div>
          <CardDescription>
            {a.generated(fmtDateTime(lastInsight.createdAt, lang))}
            {lastInsight.periodFrom && lastInsight.periodTo ? a.basedOn(day(lastInsight.periodFrom), day(lastInsight.periodTo)) : ""}
            {lastInsight.question ? a.question(a.questions[lastInsight.question]) : ""}
          </CardDescription>
          {stale && (
            <p className="mb-3 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
              <strong>{a.outOfDate}</strong> {a.outOfDateBody}
            </p>
          )}
          {(lastInsight.lang ?? "en") !== lang && lang === "ms" && (
            <p className="mb-3 text-[13px] text-muted">
              {lastInsight.source === "live-ai" ? a.liveAiEnglish : a.madeInOtherLanguage}
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            {(
              [
                ["findings", lastInsight.findings],
                ["recommendations", lastInsight.recommendations],
                ["limitations", lastInsight.limitations],
              ] as const
            ).map(([key, items]) => (
              <section key={key}>
                <h3 className="font-display text-base font-bold text-navy">{a[key]}</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {items.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
                {key === "recommendations" && (
                  <p className="mt-2 text-[13px] text-muted">{a.reviewNote}</p>
                )}
              </section>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
