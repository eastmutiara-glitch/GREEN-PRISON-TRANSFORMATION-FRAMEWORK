"use client";

import { useI18n } from "@/lib/i18n/client";

type LabelKey = "loadingData" | "loadingAccounts" | "checkingAccess";

export function LoadingBlock({ label = "loadingData" }: { label?: LabelKey }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      <span className="sr-only">{t.common[label]}</span>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl bg-slate-200" />
        ))}
      </div>
      <div className="h-72 animate-pulse rounded-xl bg-slate-200" />
    </div>
  );
}
