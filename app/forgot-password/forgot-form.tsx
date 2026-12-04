"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { FormAlert } from "@/components/layout/auth-card";
import { useI18n } from "@/lib/i18n/client";
import { requestResetAction } from "./actions";

export function ForgotForm() {
  const [state, formAction, pending] = useActionState(requestResetAction, null);
  const { t } = useI18n();
  if (state && "sent" in state) {
    return (
      <FormAlert tone="ok">{t.auth.sent}</FormAlert>
    );
  }
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="email">{t.signIn.email}</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required maxLength={254} />
      </div>
      {state && "error" in state && <FormAlert tone="error">{state.error}</FormAlert>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? t.auth.sending : t.auth.sendLink}
      </Button>
    </form>
  );
}
