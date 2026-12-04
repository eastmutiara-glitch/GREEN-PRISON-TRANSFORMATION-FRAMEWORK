// The two interface languages (ticket 20). English stays the default, so a visitor with no
// saved choice, the tests and the smoke test all see the same text as before.
export const LANGS = ["en", "ms"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

/** Cookie that remembers the choice in this browser for one year. Not a secret, not personal data. */
export const LANG_COOKIE = "gp-lang";
export const LANG_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function parseLang(value: unknown): Lang {
  return value === "ms" ? "ms" : DEFAULT_LANG;
}

/** BCP 47 tag for <html lang> and Intl formatting. */
export const HTML_LANG: Record<Lang, string> = { en: "en-MY", ms: "ms-MY" };

/** Reads the saved choice from document.cookie (browser only). */
export function langFromCookieString(cookie: string): Lang {
  const match = cookie.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${LANG_COOKIE}=`));
  return parseLang(match?.slice(LANG_COOKIE.length + 1));
}
