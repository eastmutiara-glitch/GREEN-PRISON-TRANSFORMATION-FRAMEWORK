import { Suspense } from "react";
import { LoadingBlock } from "@/components/loading";
import { getDb } from "@/db/client";
import { listStaffAccounts } from "@/lib/auth/accounts";
import { checkAccess } from "@/lib/auth/staff";
import { AccountList, AccountsHeader, CreateAccountForm } from "./accounts-admin";

async function Accounts() {
  // Checked here too, next to the data, not only in the layout.
  const access = await checkAccess("manageUsers");
  if (!access.ok) return null;
  const accounts = await listStaffAccounts(getDb());
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 2xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <CreateAccountForm />
      <AccountList accounts={accounts} currentUserId={access.staff.userId} />
    </div>
  );
}

export default function StaffAccountsPage() {
  return (
    <>
      <AccountsHeader />
      <Suspense fallback={<LoadingBlock label="loadingAccounts" />}>
        <Accounts />
      </Suspense>
    </>
  );
}
