"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => {
    console.error("[ui-error]", error.digest ?? "", error);
  }, [error]);
  return (
    <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-danger">{t.error.title}</h1>
      <p className="mt-2 text-muted">
        {t.error.body}
        {error.digest ? t.error.reference(error.digest.slice(0, 8)) : ""}
      </p>
      <Button className="mt-4" onClick={reset}>
        {t.error.retry}
      </Button>
    </div>
  );
}
