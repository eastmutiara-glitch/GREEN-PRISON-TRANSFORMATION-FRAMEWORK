"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { fingerprint } from "@/lib/fingerprint";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { useStore } from "@/lib/store";

export function InsightPanel() {
  const { lastInsight, records } = useStore();
  const { t, lang } = useI18n();
  const p = t.insightPanel;
  if (!lastInsight) {
    return (
      <Card>
        <CardTitle>{p.latestAi}</CardTitle>
        <CardDescription>{p.none}</CardDescription>
        <Link href="/ai-advisor" className="font-semibold text-emerald underline">
          {p.generateLink}
        </Link>
      </Card>
    );
  }
  const stale = lastInsight.dataFingerprint !== fingerprint(records);
  const live = lastInsight.source === "live-ai";
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle>{p.latest}</CardTitle>
        <Badge variant={live ? "live" : "example"}>{live ? t.badges.liveAi : t.badges.ruleBased}</Badge>
        {records.some((r) => r.isDemo) && <Badge variant="demo">{t.demo.usesDemo}</Badge>}
      </div>
      <CardDescription>
        {p.generated(fmtDateTime(lastInsight.createdAt, lang))}
        {lastInsight.periodFrom && lastInsight.periodTo
          ? p.basedOn(fmtDate(lastInsight.periodFrom, true, lang), fmtDate(lastInsight.periodTo, true, lang))
          : ""}
      </CardDescription>
      {stale && (
        <p className="my-2 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
          <strong>{p.outOfDate}</strong> {p.outOfDateBody}
        </p>
      )}
      {(lastInsight.lang ?? "en") !== lang && lang === "ms" && <p className="mb-2 text-[13px] text-muted">{live ? t.advisor.liveAiEnglish : p.madeInOtherLanguage}</p>}
      <ul className="list-disc space-y-1 pl-5">
        {lastInsight.findings.slice(0, 2).map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
      <Link href="/ai-advisor" className="mt-2 inline-block font-semibold text-emerald underline">
        {stale ? p.regenerate : p.open}
      </Link>
    </Card>
  );
}
