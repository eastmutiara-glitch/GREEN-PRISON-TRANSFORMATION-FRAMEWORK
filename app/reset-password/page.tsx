import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthFooter, ExpiredLinkAlert, NotSetUpAlert } from "@/components/layout/auth-card";
import { AUTH_LOADING, AuthCard } from "@/components/layout/auth-page";
import { authConfigured } from "@/lib/auth/server";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = {
  title: "Set your password / Tetapkan kata laluan · GREEN PRISON DASHBOARD",
  referrer: "no-referrer",
};

type Search = Promise<{ token?: string | string[]; error?: string | string[] }>;

async function Body({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!authConfigured()) return <NotSetUpAlert />;
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  if (sp.error || !token) return <ExpiredLinkAlert />;
  return <ResetForm token={token} />;
}

export default function ResetPasswordPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthCard subtitle="subtitleReset" footer={<AuthFooter kind="reset" />}>
      <Suspense fallback={AUTH_LOADING}>
        <Body searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
