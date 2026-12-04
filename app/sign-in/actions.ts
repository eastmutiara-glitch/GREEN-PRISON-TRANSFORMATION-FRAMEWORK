"use server";
// Sign-in and sign-out. Sign-in is rate-limited in Postgres before Neon Auth is asked (ticket 15).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { SIGN_IN_PATH } from "@/lib/auth/paths";
import { beginSignInAttempt, clientIp, hashEmail, markSignInSucceeded, WINDOW_MINUTES } from "@/lib/auth/rate-limit";
import { authConfigured, getAuth } from "@/lib/auth/server";
import { getMessages } from "@/lib/i18n/server";

/** Error details safe for logs: never the form data. */
function safeError(e: unknown) {
  const o = (e ?? {}) as { name?: string; code?: string; status?: number };
  return { name: o.name, code: o.code, status: o.status };
}

/** Wrong password, unknown email or disabled account: one generic answer for all of them. */
function isCredentialFailure(code: string, status: number): boolean {
  return status === 401 || /credential|INVALID_EMAIL|PASSWORD|BANNED|USER_NOT_FOUND/i.test(code);
}

export type SignInState = { error: string } | null;

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(128),
});

export async function signInAction(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const t = (await getMessages()).signIn;
  if (!authConfigured()) {
    return { error: t.errNotSetUp };
  }
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: t.errInvalid };
  const { email, password } = parsed.data;

  const ref = crypto.randomUUID().slice(0, 8);
  try {
    const db = getDb();
    const key = { emailHash: hashEmail(email), ip: clientIp(await headers()) };
    const attempt = await beginSignInAttempt(db, key);
    if (attempt === null) {
      return { error: t.errTooMany(WINDOW_MINUTES) };
    }
    const { error } = await getAuth().signIn.email({ email, password });
    if (!error) await markSignInSucceeded(db, attempt);
    if (error) {
      const code = String((error as { code?: string }).code ?? "");
      if (code.startsWith("NETWORK_")) {
        console.error(`[sign-in ${ref}] auth service unreachable`, code);
        return { error: t.errUnreachable(ref) };
      }
      const status = Number((error as { status?: number }).status ?? 0);
      if (isCredentialFailure(code, status)) {
        // Same message for a wrong password, an unknown email or a disabled account.
        return { error: t.errCredentials };
      }
      // Anything else is a set-up problem (for example this web address is not a trusted domain).
      const message = String((error as { message?: string }).message ?? "").replace(/\S+@\S+/g, "[email]").slice(0, 120);
      console.error(`[sign-in ${ref}] refused by auth service`, { code, status, message });
      return { error: t.errSetUp(ref) };
    }
  } catch (e) {
    console.error(`[sign-in ${ref}]`, safeError(e));
    return { error: t.errServer(ref) };
  }
  redirect("/");
}

export async function signOutAction(): Promise<void> {
  if (authConfigured()) {
    try {
      await getAuth().signOut();
    } catch (e) {
      console.error("[sign-out]", safeError(e));
    }
  }
  redirect(SIGN_IN_PATH);
}
