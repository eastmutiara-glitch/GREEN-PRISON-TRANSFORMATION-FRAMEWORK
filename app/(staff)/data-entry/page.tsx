"use client";

import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { RecordForm } from "@/components/data-entry/record-form";
import { RecordTable } from "@/components/data-entry/record-table";
import { LoadingBlock } from "@/components/loading";
import { useI18n } from "@/lib/i18n/client";
import { useStore } from "@/lib/store";
import type { DailyRecord } from "@/lib/types";

export default function DataEntryPage() {
  const { ready } = useStore();
  const { t } = useI18n();
  const [editing, setEditing] = useState<DailyRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <>
      <PageHeader title={t.dataEntry.title} description={t.dataEntry.description} />
      {!ready ? (
        <LoadingBlock />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <RecordForm
            key={editing?.id ?? "new"}
            editing={editing}
            initialSaved={editing ? null : notice}
            initialProblem={editing ? null : problem}
            onDone={(message, problemMessage) => {
              setNotice(message ?? null);
              setProblem(problemMessage ?? null);
              setEditing(null);
            }}
          />
          <RecordTable
            onEdit={(r) => {
              setNotice(null);
              setProblem(null);
              setEditing(r);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      )}
    </>
  );
}
