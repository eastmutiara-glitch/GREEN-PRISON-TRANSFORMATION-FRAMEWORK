// Server wrapper for the sign-in, forgot-password and set-password pages: reads the saved language
// (inside Suspense, because it is per request) and renders the shared card.
import type { ReactNode } from "react";
import { Suspense } from "react";
import { AuthChrome, type AuthSubtitle } from "@/components/layout/auth-card";
import { LanguageProvider } from "@/lib/i18n/client";
import { getLang } from "@/lib/i18n/server";

async function WithLanguage({ children }: { children: ReactNode }) {
  return <LanguageProvider initial={await getLang()}>{children}</LanguageProvider>;
}

export const AUTH_LOADING = <p className="text-sm text-muted">Loading… / Memuatkan…</p>;

export function AuthCard({ subtitle, children, footer }: { subtitle: AuthSubtitle; children: ReactNode; footer?: ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-navy px-4 py-10">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
        <Suspense fallback={AUTH_LOADING}>
          <WithLanguage>
            <AuthChrome subtitle={subtitle} footer={footer}>
              {children}
            </AuthChrome>
          </WithLanguage>
        </Suspense>
      </div>
    </main>
  );
}
