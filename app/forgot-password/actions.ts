"use server";
// "Forgot password": Neon Auth emails a link to /reset-password (ticket 15 follow-up). The answer is
// the same whether or not the email has an account, so the page cannot be used to find accounts.
import { headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/db/client";
import { RESET_PASSWORD_PATH } from "@/lib/auth/paths";
import { requestOrigin } from "@/lib/auth/origin";
import { beginSignInAttempt, clientIp, hashEmail, WINDOW_MINUTES } from "@/lib/auth/rate-limit";
import { authConfigured, getAuth } from "@/lib/auth/server";

export type ForgotState = { error: string } | { sent: true } | null;

const schema = z.object({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()) });

export async function requestResetAction(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  if (!authConfigured()) return { error: "Sign-in is not set up on this deployment yet. Ask the GREENPRISON AI admin." };
  const parsed = schema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { error: "Enter your work email address." };
  const { email } = parsed.data;

  const ref = crypto.randomUUID().slice(0, 8);
  try {
    const h = await headers();
    const origin = requestOrigin(h);
    if (!origin) return { error: `The link could not be prepared on this web address. (ref ${ref})` };
    // Counted like failed sign-ins (under a separate key), so the page cannot be used to flood a mailbox.
    const attempt = await beginSignInAttempt(getDb(), { emailHash: hashEmail(`reset:${email}`), ip: clientIp(h) });
    if (attempt === null) return { error: `Too many requests. Wait ${WINDOW_MINUTES} minutes and try again.` };

    const auth = getAuth() as unknown as {
      requestPasswordReset(input: { email: string; redirectTo: string }): Promise<{ error: { code?: string; status?: number; message?: string } | null }>;
    };
    const { error } = await auth.requestPasswordReset({ email, redirectTo: `${origin}${RESET_PASSWORD_PATH}` });
    if (error) {
      console.error(`[forgot-password ${ref}] refused by auth service`, {
        code: error.code,
        status: error.status,
        message: String(error.message ?? "").slice(0, 120),
      });
      return { error: `The email could not be sent. Try again shortly, or ask the admin. (ref ${ref})` };
    }
  } catch (e) {
    const o = (e ?? {}) as { name?: string; code?: string };
    console.error(`[forgot-password ${ref}]`, { name: o.name, code: o.code });
    return { error: `The email could not be sent because of a server problem. Try again shortly. (ref ${ref})` };
  }
  return { sent: true };
}
