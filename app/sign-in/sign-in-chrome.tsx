"use client";
// Sign-in page text, rendered in the browser so it changes at once when the language is switched.
import { DepartmentLogo } from "@/components/layout/department-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { useI18n } from "@/lib/i18n/client";

export function SignInChrome({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <>
      <div className="mb-4 flex justify-end">
        <LanguageSwitch tone="light" />
      </div>
      <div className="mb-3 flex justify-center">
        <DepartmentLogo size={96} decorative priority />
      </div>
      <h1 className="text-center font-display text-2xl font-bold text-navy">{t.brand.appName}</h1>
      <p className="mb-5 text-center text-sm text-muted">
        {t.brand.department} · {t.brand.pilot} · {t.brand.staffSignIn}
      </p>
      {children}
      <p className="mt-5 text-[13px] text-muted">{t.signIn.noSignUp}</p>
      <p className="mt-3 text-[13px] text-muted">{t.signIn.demoOnly}</p>
    </>
  );
}

export function SignInNotSetUp() {
  const { t } = useI18n();
  return (
    <p role="alert" className="rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
      {t.signIn.notSetUp}
    </p>
  );
}
