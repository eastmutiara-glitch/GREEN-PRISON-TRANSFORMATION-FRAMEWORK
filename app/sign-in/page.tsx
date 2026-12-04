import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { authConfigured } from "@/lib/auth/server";
import { getSignedIn } from "@/lib/auth/staff";
import { LanguageProvider } from "@/lib/i18n/client";
import { getLang } from "@/lib/i18n/server";
import { SignInChrome, SignInNotSetUp } from "./sign-in-chrome";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in / Log masuk · GREEN PRISON DASHBOARD" };

async function SignInCard() {
  await connection();
  const lang = await getLang();
  if (authConfigured() && (await getSignedIn().catch(() => null))) redirect("/");
  return (
    <LanguageProvider initial={lang}>
      <SignInChrome>{authConfigured() ? <SignInForm /> : <SignInNotSetUp />}</SignInChrome>
    </LanguageProvider>
  );
}

export default function SignInPage() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-navy px-4 py-10">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
        <Suspense fallback={<p className="text-sm text-muted">Loading… / Memuatkan…</p>}>
          <SignInCard />
        </Suspense>
      </div>
    </main>
  );
}
