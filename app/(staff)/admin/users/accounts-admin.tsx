"use client";

import { useActionState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import type { StaffAccount } from "@/lib/auth/accounts";
import { resolveRole, ROLE_LABEL, STAFF_ROLES } from "@/lib/auth/roles";
import {
  createStaffAction,
  setDisabledAction,
  setPasswordAction,
  setRoleAction,
  type ActionState,
} from "./actions";

function Result({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={
        state.ok
          ? "mt-2 rounded-lg border border-emerald/30 bg-emerald/5 px-3 py-2 text-sm text-emerald-dark"
          : "mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger"
      }
    >
      {state.message}
    </p>
  );
}

function RoleOptions() {
  return (
    <>
      {STAFF_ROLES.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABEL[r]}
        </option>
      ))}
    </>
  );
}

export function CreateAccountForm() {
  const [state, action, pending] = useActionState(createStaffAction, null);
  return (
    <Card>
      <CardTitle>New account</CardTitle>
      <CardDescription>
        Officers record data. Directors view results. Admins also manage accounts. Give the first password to the
        person directly, never by group chat.
      </CardDescription>
      <form action={action} className="space-y-3">
        <div>
          <Label htmlFor="new-name">Name</Label>
          <Input id="new-name" name="name" required maxLength={100} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="new-email">Work email</Label>
          <Input id="new-email" name="email" type="email" required maxLength={254} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="new-password">First password (12 to 128 characters)</Label>
          <Input id="new-password" name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
        </div>
        <div>
          <Label htmlFor="new-role">Role</Label>
          <Select id="new-role" name="role" defaultValue="officer">
            <RoleOptions />
          </Select>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create account"}
        </Button>
        <Result state={state} />
      </form>
    </Card>
  );
}

function AccountRow({ account, isSelf }: { account: StaffAccount; isSelf: boolean }) {
  const [roleState, roleAction, rolePending] = useActionState(setRoleAction, null);
  const [disState, disAction, disPending] = useActionState(setDisabledAction, null);
  const [pwState, pwAction, pwPending] = useActionState(setPasswordAction, null);
  const role = resolveRole(account.role, account.authRole);
  const fromConsole = role === "admin" && account.role === null;
  return (
    <li className="border-t border-line py-3 first:border-t-0">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-ink">{account.name || account.email}</p>
        {isSelf && <Badge variant="example">You</Badge>}
        {account.disabled && <Badge variant="example" className="bg-red-100 text-danger">Disabled</Badge>}
        {!role && <Badge variant="stale">No role (no access)</Badge>}
        {fromConsole && <Badge variant="stale">Admin set in Neon Console: save the role here</Badge>}
      </div>
      <p className="text-sm text-muted">{account.email}</p>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <form action={roleAction} className="flex items-end gap-2">
          <input type="hidden" name="userId" value={account.userId} />
          <div>
            <Label htmlFor={`role-${account.userId}`}>Role</Label>
            <Select id={`role-${account.userId}`} name="role" defaultValue={role ?? "officer"} className="w-36">
              <RoleOptions />
            </Select>
          </div>
          <Button type="submit" variant="outline" disabled={rolePending}>
            {rolePending ? "Saving…" : role && !fromConsole ? "Save role" : "Give role"}
          </Button>
        </form>
        {!isSelf && (
          <form action={disAction}>
            <input type="hidden" name="userId" value={account.userId} />
            <input type="hidden" name="disabled" value={account.disabled ? "false" : "true"} />
            <Button type="submit" variant={account.disabled ? "outline" : "destructive"} disabled={disPending}>
              {account.disabled ? "Enable" : "Disable"}
            </Button>
          </form>
        )}
      </div>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-emerald">Set a new password</summary>
        <form action={pwAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="userId" value={account.userId} />
          <div className="min-w-56 flex-1">
            <Label htmlFor={`pw-${account.userId}`}>New password (12 to 128 characters)</Label>
            <Input id={`pw-${account.userId}`} name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
          </div>
          <Button type="submit" variant="outline" disabled={pwPending}>
            {pwPending ? "Saving…" : "Set password"}
          </Button>
        </form>
      </details>
      <Result state={roleState} />
      <Result state={disState} />
      <Result state={pwState} />
    </li>
  );
}

export function AccountList({ accounts, currentUserId }: { accounts: StaffAccount[]; currentUserId: string }) {
  return (
    <Card>
      <CardTitle>Accounts</CardTitle>
      <CardDescription>{accounts.length} account{accounts.length === 1 ? "" : "s"}. A disabled account cannot sign in.</CardDescription>
      <ul>
        {accounts.map((a) => (
          <AccountRow key={a.userId} account={a} isSelf={a.userId === currentUserId} />
        ))}
      </ul>
    </Card>
  );
}
