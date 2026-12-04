"use server";
// Second half of "forgot password": the emailed link lands on /reset-password?token=…, and this
// action saves the new password with that one-time token. Neon Auth ends the account's other
// sessions (revoke_sessions_on_password_reset is on).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { MIN_PASSWORD_LENGTH, SIGN_IN_PATH } from "@/lib/auth/paths";
import { beginSignInAttempt, clientIp, hashEmail, markSignInSucceeded, WINDOW_MINUTES } from "@/lib/auth/rate-limit";
import { authConfigured, getAuth } from "@/lib/auth/server";
import { messages, type Messages } from "@/lib/i18n/messages";
import { getLang } from "@/lib/i18n/server";

export type ResetState = { error: string } | null;

const schemaFor = (t: Messages["auth"]) =>
  z
    .object({
      token: z.string().min(8).max(512),
      password: z.string().min(MIN_PASSWORD_LENGTH, t.errMinLength(MIN_PASSWORD_LENGTH)).max(128),
      confirm: z.string(),
    })
    .refine((v) => v.password === v.confirm, { message: t.errMismatch, path: ["confirm"] });

export async function resetPasswordAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const m = messages(await getLang());
  const t = m.auth;
  if (!authConfigured()) return { error: m.signIn.errNotSetUp };
  const parsed = schemaFor(t).safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? t.errCheckForm };
  const { token, password } = parsed.data;

  const ref = crypto.randomUUID().slice(0, 8);
  try {
    const db = getDb();
    const attempt = await beginSignInAttempt(db, { emailHash: hashEmail(`reset-token:${token}`), ip: clientIp(await headers()) });
    if (attempt === null) return { error: t.errTooManyAttempts(WINDOW_MINUTES) };
    const auth = getAuth() as unknown as {
      resetPassword(input: { newPassword: string; token: string }): Promise<{ error: { code?: string; status?: number; message?: string } | null }>;
    };
    const { error } = await auth.resetPassword({ newPassword: password, token });
    if (error) {
      const code = String(error.code ?? "");
      if (/TOKEN|EXPIRED/i.test(code) || error.status === 400) {
        return { error: t.errExpired };
      }
      if (/PASSWORD/i.test(code)) return { error: t.errPasswordRefused };
      console.error(`[reset-password ${ref}] refused by auth service`, {
        code,
        status: error.status,
        message: String(error.message ?? "").slice(0, 120),
      });
      return { error: t.errNotSaved(ref) };
    }
    await markSignInSucceeded(db, attempt);
  } catch (e) {
    const o = (e ?? {}) as { name?: string; code?: string };
    console.error(`[reset-password ${ref}]`, { name: o.name, code: o.code });
    return { error: t.errNotSavedServer(ref) };
  }
  redirect(`${SIGN_IN_PATH}?password=set`);
}
