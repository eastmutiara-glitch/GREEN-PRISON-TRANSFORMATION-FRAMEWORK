// The visitor's language on the server (pages, server actions). Falls back to English when there
// is no request (tests, prerendering) or no saved choice.
import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, parseLang, type Lang } from "./config";
import { messages } from "./messages";

export async function getLang(): Promise<Lang> {
  try {
    return parseLang((await cookies()).get(LANG_COOKIE)?.value);
  } catch {
    return "en";
  }
}

export async function getMessages() {
  return messages(await getLang());
}
