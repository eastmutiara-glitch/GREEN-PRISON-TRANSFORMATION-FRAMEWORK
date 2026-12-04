"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { FormAlert } from "@/components/layout/auth-card";
import { requestResetAction } from "./actions";

export function ForgotForm() {
  const [state, formAction, pending] = useActionState(requestResetAction, null);
  if (state && "sent" in state) {
    return (
      <FormAlert tone="ok">
        If that email has a GREENPRISON AI account, a link to set a new password is on its way. It works for one
        hour. Check the spam folder if it does not arrive within a few minutes.
      </FormAlert>
    );
  }
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div>
        <Label htmlFor="email">Work email</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required maxLength={254} />
      </div>
      {state && "error" in state && <FormAlert tone="error">{state.error}</FormAlert>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Sending…" : "Email me a link"}
      </Button>
    </form>
  );
}
