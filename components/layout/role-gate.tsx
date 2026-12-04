// Server-side page gate for one permission. Use it in a segment layout, inside Suspense.
import { Suspense } from "react";
import { AccessProblem } from "@/components/layout/access-problem";
import { LoadingBlock } from "@/components/loading";
import type { Permission } from "@/lib/auth/roles";
import { requirePage } from "@/lib/auth/staff";

async function Gate({ permission, children }: { permission: Permission; children: React.ReactNode }) {
  const staff = await requirePage(permission);
  if (typeof staff === "string") return <AccessProblem reason={staff} />;
  return <>{children}</>;
}

export function RoleGate({ permission, children }: { permission: Permission; children: React.ReactNode }) {
  return (
    <Suspense fallback={<LoadingBlock label="Checking access…" />}>
      <Gate permission={permission}>{children}</Gate>
    </Suspense>
  );
}
