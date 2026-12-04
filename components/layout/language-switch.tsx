"use client";
// Visible English / Bahasa Malaysia switch (ticket 20). The choice is saved in a cookie for this
// browser, so it is remembered on the sign-in page and on every staff page.
import { LANGS, type Lang } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

export function LanguageSwitch({ tone = "dark", className }: { tone?: "dark" | "light"; className?: string }) {
  const { lang, t, setLang, pending } = useI18n();
  if (!setLang) return null;
  const full: Record<Lang, string> = { en: t.language.en, ms: t.language.ms };
  const short: Record<Lang, string> = { en: t.language.enShort, ms: t.language.msShort };
  return (
    <div
      role="group"
      aria-label={`${t.language.label} / ${lang === "en" ? "Bahasa" : "Language"}`}
      aria-busy={pending || undefined}
      className={cn(
        "inline-flex rounded-lg p-0.5 text-sm font-semibold",
        tone === "dark" ? "bg-white/10" : "border border-line bg-canvas",
        className,
      )}
    >
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          lang={l === "ms" ? "ms" : "en"}
          aria-pressed={lang === l}
          title={full[l]}
          onClick={() => lang !== l && setLang(l)}
          className={cn(
            "min-h-11 min-w-11 rounded-md px-3 focus-visible:outline-3 focus-visible:outline-gold",
            lang === l
              ? tone === "dark"
                ? "bg-white text-navy"
                : "bg-emerald text-white"
              : tone === "dark"
                ? "text-slate-200 hover:bg-white/10"
                : "text-ink hover:bg-white",
          )}
        >
          <span aria-hidden>{short[l]}</span>
          <span className="sr-only">{full[l]}</span>
        </button>
      ))}
    </div>
  );
}
