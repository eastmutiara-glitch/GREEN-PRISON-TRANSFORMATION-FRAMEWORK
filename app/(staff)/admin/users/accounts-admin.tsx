"use client";

import { useActionState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import type { StaffAccount } from "@/lib/auth/accounts";
import { resolveRole, STAFF_ROLES } from "@/lib/auth/roles";
import { useI18n } from "@/lib/i18n/client";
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

export function AccountsHeader() {
  const { t } = useI18n();
  return <PageHeader title={t.admin.title} description={t.admin.description} />;
}

function RoleOptions() {
  const { t } = useI18n();
  return (
    <>
      {STAFF_ROLES.map((r) => (
        <option key={r} value={r}>
          {t.roles[r]}
        </option>
      ))}
    </>
  );
}

export function CreateAccountForm() {
  const [state, action, pending] = useActionState(createStaffAction, null);
  const { t } = useI18n();
  const a = t.admin;
  return (
    <Card>
      <CardTitle>{a.newTitle}</CardTitle>
      <CardDescription>{a.newDescription}</CardDescription>
      <form action={action} className="space-y-3">
        <div>
          <Label htmlFor="new-name">{a.name}</Label>
          <Input id="new-name" name="name" required maxLength={100} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="new-email">{a.email}</Label>
          <Input id="new-email" name="email" type="email" required maxLength={254} autoComplete="off" />
        </div>
        <div>
          <Label htmlFor="new-password">{a.firstPassword}</Label>
          <Input id="new-password" name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
        </div>
        <div>
          <Label htmlFor="new-role">{a.role}</Label>
          <Select id="new-role" name="role" defaultValue="officer">
            <RoleOptions />
          </Select>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? a.creating : a.create}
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
  const { t } = useI18n();
  const a = t.admin;
  return (
    <li className="border-t border-line py-3 first:border-t-0">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-semibold text-ink">{account.name || account.email}</p>
        {isSelf && <Badge variant="example">{a.you}</Badge>}
        {account.disabled && <Badge variant="example" className="bg-red-100 text-danger">{a.disabled}</Badge>}
        {!role && <Badge variant="stale">{a.noRole}</Badge>}
        {fromConsole && <Badge variant="stale">{a.fromConsole}</Badge>}
      </div>
      <p className="text-sm text-muted">{account.email}</p>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <form action={roleAction} className="flex items-end gap-2">
          <input type="hidden" name="userId" value={account.userId} />
          <div>
            <Label htmlFor={`role-${account.userId}`}>{a.role}</Label>
            <Select id={`role-${account.userId}`} name="role" defaultValue={role ?? "officer"} className="w-36">
              <RoleOptions />
            </Select>
          </div>
          <Button type="submit" variant="outline" disabled={rolePending}>
            {rolePending ? a.saving : role && !fromConsole ? a.saveRole : a.giveRole}
          </Button>
        </form>
        {!isSelf && (
          <form action={disAction}>
            <input type="hidden" name="userId" value={account.userId} />
            <input type="hidden" name="disabled" value={account.disabled ? "false" : "true"} />
            <Button type="submit" variant={account.disabled ? "outline" : "destructive"} disabled={disPending}>
              {account.disabled ? a.enable : a.disable}
            </Button>
          </form>
        )}
      </div>
      <details className="mt-2">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-emerald">{a.newPasswordSummary}</summary>
        <form action={pwAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="userId" value={account.userId} />
          <div className="min-w-56 flex-1">
            <Label htmlFor={`pw-${account.userId}`}>{a.newPassword}</Label>
            <Input id={`pw-${account.userId}`} name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
          </div>
          <Button type="submit" variant="outline" disabled={pwPending}>
            {pwPending ? a.saving : a.setPassword}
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
  const { t } = useI18n();
  return (
    <Card>
      <CardTitle>{t.admin.listTitle}</CardTitle>
      <CardDescription>{t.admin.listDescription(accounts.length)}</CardDescription>
      <ul>
        {accounts.map((a) => (
          <AccountRow key={a.userId} account={a} isSelf={a.userId === currentUserId} />
        ))}
      </ul>
    </Card>
  );
}
