import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthCard, FormAlert } from "@/components/layout/auth-card";
import { SIGN_IN_PATH } from "@/lib/auth/paths";
import { authConfigured } from "@/lib/auth/server";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password · GREENPRISON AI" };

async function Body() {
  await connection();
  if (!authConfigured()) {
    return <FormAlert tone="error">Sign-in is not set up on this deployment yet. Ask the GREENPRISON AI admin.</FormAlert>;
  }
  return <ForgotForm />;
}

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      subtitle="Set a new password"
      footer={
        <p className="mt-5 text-[13px] text-muted">
          Enter the email your account uses and we will send a link to choose a new password.{" "}
          <Link href={SIGN_IN_PATH} className="font-medium text-navy underline">
            Back to sign-in
          </Link>
        </p>
      }
    >
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <Body />
      </Suspense>
    </AuthCard>
  );
}
