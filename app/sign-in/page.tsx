import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { authConfigured } from "@/lib/auth/server";
import { getSignedIn } from "@/lib/auth/staff";
import { DepartmentLogo } from "@/components/layout/department-logo";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · GREENPRISON AI" };

async function SignInBody() {
  await connection();
  if (!authConfigured()) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
        Sign-in is not set up on this deployment yet, so the app is closed. Ask the GREENPRISON AI admin.
      </p>
    );
  }
  if (await getSignedIn().catch(() => null)) redirect("/");
  return <SignInForm />;
}

export default function SignInPage() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center bg-navy px-4 py-10">
      <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
        <div className="mb-3 flex justify-center">
          <DepartmentLogo size={96} decorative priority />
        </div>
        <p className="font-display text-2xl font-bold text-navy">GREENPRISON AI</p>
        <p className="mb-5 text-sm text-muted">Jabatan Penjara Malaysia · Pilot MVP · Staff sign-in</p>
        <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
          <SignInBody />
        </Suspense>
        <p className="mt-5 text-[13px] text-muted">
          Accounts are created by the GREENPRISON AI admin. There is no public sign-up. Forgotten your password? Ask
          the admin to set a new one.
        </p>
        <p className="mt-3 text-[13px] text-muted">MVP with demonstration data only. Not actual Kajang Prison results.</p>
      </div>
    </main>
  );
}
