"use client";

import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { FormAlert } from "@/components/layout/auth-card";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/paths";
import { useI18n } from "@/lib/i18n/client";
import { resetPasswordAction } from "./actions";

export function ResetForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(resetPasswordAction, null);
  const { t } = useI18n();
  // The token stays in this form only: take it out of the address bar and browser history.
  useEffect(() => {
    if (location.search.includes("token=")) history.replaceState(null, "", location.pathname);
  }, []);
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <div>
        <Label htmlFor="password">{t.auth.newPassword}</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          maxLength={128}
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="mt-1 text-[13px] text-muted">
          {t.auth.atLeast(MIN_PASSWORD_LENGTH)}
        </p>
      </div>
      <div>
        <Label htmlFor="confirm">{t.auth.typeAgain}</Label>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required maxLength={128} />
      </div>
      {state?.error && <FormAlert tone="error">{state.error}</FormAlert>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t.auth.saving : t.auth.savePassword}
      </Button>
    </form>
  );
}
