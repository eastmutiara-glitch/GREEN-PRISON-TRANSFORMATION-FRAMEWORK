"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/client";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-line bg-white p-8 text-center">
      <h1 className="font-display text-2xl font-bold text-navy">{t.notFound.title}</h1>
      <p className="mt-2 text-muted">{t.notFound.body}</p>
      <Link href="/" className="mt-4 inline-block font-semibold text-emerald underline">
        {t.notFound.link}
      </Link>
    </div>
  );
}
