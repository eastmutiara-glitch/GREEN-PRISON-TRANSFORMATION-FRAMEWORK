"use client";

import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export function StoreNotices() {
  const { notice, saveFailed, dismissNotice } = useStore();
  const { t } = useI18n();
  if (!notice && !saveFailed) return null;
  const text =
    notice === "replaced-invalid"
      ? t.storeNotices.replaced
      : t.storeNotices.notSaving;
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
      <span>{text}</span>
      {notice && (
        <Button size="sm" variant="outline" onClick={dismissNotice}>
          {t.storeNotices.dismiss}
        </Button>
      )}
    </div>
  );
}
