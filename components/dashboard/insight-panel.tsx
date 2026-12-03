"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { fingerprint } from "@/lib/fingerprint";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { useStore } from "@/lib/store";

export function InsightPanel() {
  const { lastInsight, records } = useStore();
  if (!lastInsight) {
    return (
      <Card>
        <CardTitle>Latest AI insight</CardTitle>
        <CardDescription>No insight has been generated for this data yet.</CardDescription>
        <Link href="/ai-advisor" className="font-semibold text-emerald underline">
          Generate insights in the AI Advisor
        </Link>
      </Card>
    );
  }
  const stale = lastInsight.dataFingerprint !== fingerprint(records);
  const live = lastInsight.source === "live-ai";
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle>Latest insight</CardTitle>
        <Badge variant={live ? "live" : "example"}>{live ? "Live AI" : "Rule-based example · not AI"}</Badge>
        {records.some((r) => r.isDemo) && <Badge variant="demo">Uses demo data</Badge>}
      </div>
      <CardDescription>
        Generated {fmtDateTime(lastInsight.createdAt)}
        {lastInsight.periodFrom && lastInsight.periodTo
          ? `. Based on all records, ${fmtDate(lastInsight.periodFrom)} to ${fmtDate(lastInsight.periodTo)}, which may differ from the date range above.`
          : ""}
      </CardDescription>
      {stale && (
        <p className="my-2 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
          <strong>Out of date.</strong> Records changed after this insight was generated.
        </p>
      )}
      <ul className="list-disc space-y-1 pl-5">
        {lastInsight.findings.slice(0, 2).map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
      <Link href="/ai-advisor" className="mt-2 inline-block font-semibold text-emerald underline">
        {stale ? "Regenerate in the AI Advisor" : "Open the AI Advisor"}
      </Link>
    </Card>
  );
}
