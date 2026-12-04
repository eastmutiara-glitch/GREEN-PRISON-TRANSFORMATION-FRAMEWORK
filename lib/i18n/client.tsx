"use client";
// Language for client components. Inside LanguageProvider the server already read the cookie, so
// the first render matches the server. Outside it (error pages, loading placeholders) the cookie is
// read in the browser after hydration.
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { setLanguageAction } from "./actions";
import { HTML_LANG, langFromCookieString, type Lang } from "./config";
import { messages, type Messages } from "./messages";

type LanguageState = { lang: Lang; setLang: (lang: Lang) => void; pending: boolean };

const LanguageContext = createContext<LanguageState | null>(null);

export function LanguageProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLocal] = useState<Lang>(initial);
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  // Follow the server if the saved choice changed elsewhere (for example in another tab).
  const [seen, setSeen] = useState<Lang>(initial);
  if (seen !== initial) {
    setSeen(initial);
    setLocal(initial);
  }
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[lang];
  }, [lang]);

  const setLang = useCallback(
    (next: Lang) => {
      setLocal(next); // client text changes at once
      startTransition(async () => {
        await setLanguageAction(next); // remembered for next time
        router.refresh(); // server-rendered text follows
      });
    },
    [router],
  );

  return <LanguageContext value={{ lang, setLang, pending }}>{children}</LanguageContext>;
}

const noSubscribe = () => () => {};

export function useI18n(): { lang: Lang; t: Messages; setLang: ((lang: Lang) => void) | null; pending: boolean } {
  const ctx = useContext(LanguageContext);
  const cookieLang = useSyncExternalStore(
    noSubscribe,
    () => langFromCookieString(document.cookie),
    () => "en" as Lang,
  );
  const lang = ctx?.lang ?? cookieLang;
  return { lang, t: messages(lang), setLang: ctx?.setLang ?? null, pending: ctx?.pending ?? false };
}
