"use client";

import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";

export function StoreNotices() {
  const { notice, saveFailed, dismissNotice } = useStore();
  if (!notice && !saveFailed) return null;
  const text =
    notice === "replaced-invalid"
      ? "Saved data could not be read and was replaced with demo data. A copy of the old data was kept in this browser."
      : "This browser is not saving data. Changes will be lost when you close the page.";
  return (
    <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
      <span>{text}</span>
      {notice && (
        <Button size="sm" variant="outline" onClick={dismissNotice}>
          Dismiss
        </Button>
      )}
    </div>
  );
}
