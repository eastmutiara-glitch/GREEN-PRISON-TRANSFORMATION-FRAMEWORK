import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { authConfigured } from "@/lib/auth/server";
import { getSignedIn } from "@/lib/auth/staff";
import { DepartmentLogo } from "@/components/layout/department-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { LanguageProvider } from "@/lib/i18n/client";
import { getLang } from "@/lib/i18n/server";
import { messages } from "@/lib/i18n/messages";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in / Log masuk · GREEN PRISON DASHBOARD" };

async function SignInCard() {
  await connection();
  const lang = await getLang();
  const t = messages(lang);
  let body: React.ReactNode;
  if (!authConfigured()) {
    body = (
      <p role="alert" className="rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
        {t.signIn.notSetUp}
      </p>
    );
  } else {
    if (await getSignedIn().catch(() => null)) redirect("/");
    body = <SignInForm />;
  }
  return (
    <LanguageProvider initial={lang}>
      <div className="mb-4 flex justify-end">
        <LanguageSwitch tone="light" />
      </div>
      <div className="mb-3 flex justify-center">
        <DepartmentLogo size={96} />
      </div>
      <h1 className="text-center font-display text-2xl font-bold text-navy">{t.brand.appName}</h1>
      <p className="mb-5 text-center text-sm text-muted">
        {t.brand.department} · {t.brand.pilot} · {t.brand.staffSignIn}
      </p>
      {body}
      <p className="mt-5 text-[13px] text-muted">{t.signIn.noSignUp}</p>
      <p className="mt-3 text-[13px] text-muted">{t.signIn.demoOnly}</p>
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
