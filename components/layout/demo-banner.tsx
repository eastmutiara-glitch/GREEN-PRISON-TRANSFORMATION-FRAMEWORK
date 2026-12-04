"use client";

import { useI18n } from "@/lib/i18n/client";

export function DemoBanner() {
  const { t } = useI18n();
  return (
    <div
      role="note"
      className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark"
    >
      <strong className="whitespace-nowrap">{t.demo.bannerTag}</strong>
      <span>{t.demo.bannerText}</span>
    </div>
  );
}
