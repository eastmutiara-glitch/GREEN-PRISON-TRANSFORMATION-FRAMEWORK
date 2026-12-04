import type { ReactNode } from "react";
import { DepartmentLogo } from "@/components/layout/department-logo";

/** The white card on navy used by the sign-in, forgot-password and set-password pages. */
export function AuthCard({ subtitle, children, footer }: { subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-navy px-4 py-10">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
        <div className="mb-3 flex justify-center">
          <DepartmentLogo size={96} decorative priority />
        </div>
        <p className="font-display text-2xl font-bold text-navy">GREENPRISON AI</p>
        <p className="mb-5 text-sm text-muted">Jabatan Penjara Malaysia · Pilot MVP · {subtitle}</p>
        {children}
        {footer}
        <p className="mt-3 text-[13px] text-muted">MVP with demonstration data only. Not actual Kajang Prison results.</p>
      </div>
    </main>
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
