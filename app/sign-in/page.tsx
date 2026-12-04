import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AuthFooter, AuthText, FormAlert, NotSetUpAlert } from "@/components/layout/auth-card";
import { AUTH_LOADING, AuthCard } from "@/components/layout/auth-page";
import { authConfigured } from "@/lib/auth/server";
import { getSignedIn } from "@/lib/auth/staff";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in / Log masuk · GREEN PRISON DASHBOARD" };

type Search = Promise<{ password?: string | string[] }>;

async function SignInBody({ searchParams }: { searchParams: Search }) {
  await connection();
  if (!authConfigured()) return <NotSetUpAlert />;
  if (await getSignedIn().catch(() => null)) redirect("/");
  const { password } = await searchParams;
  return (
    <div className="space-y-4">
      {password === "set" && (
        <FormAlert tone="ok">
          <AuthText k="passwordSaved" />
        </FormAlert>
      )}
      <SignInForm />
    </div>
  );
}

export default function SignInPage({ searchParams }: { searchParams: Search }) {
  return (
    <AuthCard subtitle="subtitleSignIn" footer={<AuthFooter kind="sign-in" />}>
      <Suspense fallback={AUTH_LOADING}>
        <SignInBody searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}
