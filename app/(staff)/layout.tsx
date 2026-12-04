// Every staff page sits behind this layout. It reads the session and the role on the server
// (inside Suspense, because the session is per request) before any page content is sent.
import { Suspense } from "react";
import { AccessProblem } from "@/components/layout/access-problem";
import { DemoBanner } from "@/components/layout/demo-banner";
import { Sidebar } from "@/components/layout/sidebar";
import { StoreNotices } from "@/components/layout/store-notices";
import { LoadingBlock } from "@/components/loading";
import { requirePage } from "@/lib/auth/staff";
import { StaffProvider } from "@/lib/auth/staff-context";
import { StoreProvider } from "@/lib/store";

async function StaffShell({ children }: { children: React.ReactNode }) {
  const staff = await requirePage("viewDashboard");
  if (typeof staff === "string") {
    return (
      <main id="main" className="mx-auto max-w-3xl px-4 py-10">
        <AccessProblem reason={staff} showSignOut />
      </main>
    );
  }
  return (
    <StaffProvider staff={{ name: staff.name, email: staff.email, role: staff.role }}>
      <StoreProvider>
        <div className="min-h-dvh md:flex">
          <Sidebar />
          <main id="main" className="min-w-0 flex-1 px-4 py-5 md:px-7">
            <DemoBanner />
            <StoreNotices />
            {children}
          </main>
        </div>
      </StoreProvider>
    </StaffProvider>
  );
}

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="p-6">
          <LoadingBlock />
        </div>
      }
    >
      <StaffShell>{children}</StaffShell>
    </Suspense>
  );
}
