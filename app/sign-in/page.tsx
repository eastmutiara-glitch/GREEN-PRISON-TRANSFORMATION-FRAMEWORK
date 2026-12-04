import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard, FormAlert } from "@/components/layout/auth-card";
import { FORGOT_PASSWORD_PATH } from "@/lib/auth/paths";
import { authConfigured } from "@/lib/auth/server";
import { getSignedIn } from "@/lib/auth/staff";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · GREENPRISON AI" };

type Search = Promise<{ password?: string | string[] }>;

async function SignInBody({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!authConfigured()) {
    return (
      <p role="alert" className="rounded-lg border border-amber-200 bg-gold-light px-3 py-2 text-sm text-gold-dark">
        Sign-in is not set up on this deployment yet, so the app is closed. Ask the GREENPRISON AI admin.
      </p>
    );
  }
  if (await getSignedIn().catch(() => null)) redirect("/");
  const { password } = await searchParams;
  return (
    <div className="space-y-4">
      {password === "set" && <FormAlert tone="ok">Your new password is saved. Sign in with it now.</FormAlert>}
      <SignInForm />
    </div>
  );
}

export default function SignInPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthCard
      subtitle="Staff sign-in"
      footer={
        <p className="mt-5 text-[13px] text-muted">
          Accounts are created by the GREENPRISON AI admin. There is no public sign-up.{" "}
          <Link href={FORGOT_PASSWORD_PATH} className="font-medium text-navy underline">
            Forgot your password?
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <SignInBody searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
