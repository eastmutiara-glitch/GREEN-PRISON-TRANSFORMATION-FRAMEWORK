import { RoleGate } from "@/components/layout/role-gate";

// Admins only (ARCHITECTURE.md 15.2). Each page and action below checks again.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <RoleGate permission="manageUsers">{children}</RoleGate>;
}
