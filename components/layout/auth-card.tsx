"use client";
// The white card on navy used by the sign-in, forgot-password and set-password pages, with the
// EN / BM switch. Its text is rendered in the browser so it changes at once with the language.
import Link from "next/link";
import type { ReactNode } from "react";
import { DepartmentLogo } from "@/components/layout/department-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { FORGOT_PASSWORD_PATH, SIGN_IN_PATH } from "@/lib/auth/paths";
import { useI18n } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";

export type AuthSubtitle = "subtitleSignIn" | "subtitleForgot" | "subtitleReset";

export function AuthChrome({ subtitle, children, footer }: { subtitle: AuthSubtitle; children: ReactNode; footer?: ReactNode }) {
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
        {t.brand.department} · {t.brand.pilot} · {t.auth[subtitle]}
      </p>
      {children}
      {footer}
      <p className="mt-3 text-[13px] text-muted">{t.signIn.demoOnly}</p>
    </>
  );
}

/** Footer line under each card. */
export function AuthFooter({ kind }: { kind: "sign-in" | "forgot" | "reset" }) {
  const { t } = useI18n();
  const link = "font-medium text-navy underline";
  return (
    <p className="mt-5 text-[13px] text-muted">
      {kind === "sign-in" && (
        <>
          {t.signIn.noSignUp}{" "}
          <Link href={FORGOT_PASSWORD_PATH} className={link}>
            {t.auth.forgotLink}
          </Link>
        </>
      )}
      {kind === "forgot" && (
        <>
          {t.auth.forgotIntro}{" "}
          <Link href={SIGN_IN_PATH} className={link}>
            {t.auth.backToSignIn}
          </Link>
        </>
      )}
      {kind === "reset" && (
        <Link href={SIGN_IN_PATH} className={link}>
          {t.auth.backToSignIn}
        </Link>
      )}
    </p>
  );
}

type TextKey = { [K in keyof Messages["auth"]]: Messages["auth"][K] extends string ? K : never }[keyof Messages["auth"]];

/** A fixed text from the auth pages, in the chosen language. */
export function AuthText({ k }: { k: TextKey }) {
  const { t } = useI18n();
  return <>{t.auth[k]}</>;
}

export function NotSetUpAlert() {
  const { t } = useI18n();
  return <FormAlert tone="error">{t.signIn.errNotSetUp}</FormAlert>;
}

export function ExpiredLinkAlert() {
  const { t } = useI18n();
  return (
    <FormAlert tone="error">
      {t.auth.linkExpired}{" "}
      <Link href={FORGOT_PASSWORD_PATH} className="font-medium underline">
        {t.auth.askNewOne}
      </Link>
      .
    </FormAlert>
  );
}

export function FormAlert({ tone, children }: { tone: "error" | "ok"; children: ReactNode }) {
  const cls =
    tone === "error"
      ? "border-red-200 bg-red-50 text-danger"
      : "border-emerald/30 bg-emerald-light text-emerald-dark";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2 text-sm ${cls}`}>
      {children}
    </p>
  );
}
