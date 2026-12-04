"use server";
// Saves the language choice. Anyone may call it (it only sets a preference cookie), so the
// value is checked and nothing else is read or written.
import { cookies } from "next/headers";
import { LANG_COOKIE, LANG_COOKIE_MAX_AGE, parseLang } from "./config";

export async function setLanguageAction(value: string): Promise<void> {
  (await cookies()).set(LANG_COOKIE, parseLang(value), {
    path: "/",
    maxAge: LANG_COOKIE_MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
