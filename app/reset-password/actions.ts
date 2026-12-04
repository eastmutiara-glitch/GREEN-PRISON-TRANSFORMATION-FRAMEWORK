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

export type ResetState = { error: string } | null;

const schema = z
  .object({
    token: z.string().min(8).max(512),
    password: z.string().min(MIN_PASSWORD_LENGTH, `Use at least ${MIN_PASSWORD_LENGTH} characters.`).max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "The two passwords do not match.", path: ["confirm"] });

export async function resetPasswordAction(_prev: ResetState, formData: FormData): Promise<ResetState> {
  if (!authConfigured()) return { error: "Sign-in is not set up on this deployment yet. Ask the GREENPRISON AI admin." };
  const parsed = schema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form and try again." };
  const { token, password } = parsed.data;

  const ref = crypto.randomUUID().slice(0, 8);
  try {
    const db = getDb();
    const attempt = await beginSignInAttempt(db, { emailHash: hashEmail(`reset-token:${token}`), ip: clientIp(await headers()) });
    if (attempt === null) return { error: `Too many attempts. Wait ${WINDOW_MINUTES} minutes and try again.` };
    const auth = getAuth() as unknown as {
      resetPassword(input: { newPassword: string; token: string }): Promise<{ error: { code?: string; status?: number; message?: string } | null }>;
    };
    const { error } = await auth.resetPassword({ newPassword: password, token });
    if (error) {
      const code = String(error.code ?? "");
      if (/TOKEN|EXPIRED/i.test(code) || error.status === 400) {
        return { error: "This link has expired or was already used. Ask for a new one on the forgot-password page." };
      }
      if (/PASSWORD/i.test(code)) return { error: "That password was not accepted. Choose a longer one." };
      console.error(`[reset-password ${ref}] refused by auth service`, {
        code,
        status: error.status,
        message: String(error.message ?? "").slice(0, 120),
      });
      return { error: `The password could not be saved. Try again shortly. (ref ${ref})` };
    }
    await markSignInSucceeded(db, attempt);
  } catch (e) {
    const o = (e ?? {}) as { name?: string; code?: string };
    console.error(`[reset-password ${ref}]`, { name: o.name, code: o.code });
    return { error: `The password could not be saved because of a server problem. Try again shortly. (ref ${ref})` };
  }
  redirect(`${SIGN_IN_PATH}?password=set`);
}
