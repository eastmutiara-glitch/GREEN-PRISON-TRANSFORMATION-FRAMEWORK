import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthFooter, NotSetUpAlert } from "@/components/layout/auth-card";
import { AUTH_LOADING, AuthCard } from "@/components/layout/auth-page";
import { authConfigured } from "@/lib/auth/server";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Forgot password / Terlupa kata laluan · GREEN PRISON DASHBOARD" };

async function Body() {
  await connection();
  if (!authConfigured()) return <NotSetUpAlert />;
  return <ForgotForm />;
}

export default function ForgotPasswordPage() {
  return (
    <AuthCard subtitle="subtitleForgot" footer={<AuthFooter kind="forgot" />}>
      <Suspense fallback={AUTH_LOADING}>
        <Body />
      </Suspense>
    </AuthCard>
  );
}
