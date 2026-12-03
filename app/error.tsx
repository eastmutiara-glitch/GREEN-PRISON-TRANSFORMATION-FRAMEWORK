"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("[ui-error]", error.digest ?? "", error);
  }, [error]);
  return (
    <div className="rounded-xl border border-red-200 bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-danger">Something went wrong</h1>
      <p className="mt-2 text-muted">
        Please try again.{error.digest ? ` Reference: ${error.digest.slice(0, 8)}.` : ""}
      </p>
      <Button className="mt-4" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
