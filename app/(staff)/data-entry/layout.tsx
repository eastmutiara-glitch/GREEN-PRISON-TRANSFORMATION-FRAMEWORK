import { RoleGate } from "@/components/layout/role-gate";

// Officers and admins only (ARCHITECTURE.md 15.2). Directors view the dashboard instead.
export default function DataEntryLayout({ children }: { children: React.ReactNode }) {
  return <RoleGate permission="editRecords">{children}</RoleGate>;
}
