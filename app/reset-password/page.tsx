import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard, FormAlert } from "@/components/layout/auth-card";
import { FORGOT_PASSWORD_PATH, SIGN_IN_PATH } from "@/lib/auth/paths";
import { authConfigured } from "@/lib/auth/server";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Set your password · GREENPRISON AI", referrer: "no-referrer" };

type Search = Promise<{ token?: string | string[]; error?: string | string[] }>;

async function Body({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!authConfigured()) {
    return <FormAlert tone="error">Sign-in is not set up on this deployment yet. Ask the GREENPRISON AI admin.</FormAlert>;
  }
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  if (sp.error || !token) {
    return (
      <FormAlert tone="error">
        This link has expired or was already used.{" "}
        <Link href={FORGOT_PASSWORD_PATH} className="font-medium underline">
          Ask for a new one
        </Link>
        .
      </FormAlert>
    );
  }
  return <ResetForm token={token} />;
}

export default function ResetPasswordPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthCard
      subtitle="Set your password"
      footer={
        <p className="mt-5 text-[13px] text-muted">
          <Link href={SIGN_IN_PATH} className="font-medium text-navy underline">
            Back to sign-in
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Body searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
