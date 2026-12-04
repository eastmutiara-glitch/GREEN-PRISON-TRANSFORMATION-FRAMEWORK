// Who may do what (ARCHITECTURE.md section 15.2). Pure functions, no server or browser code,
// so the same rules can be tested and shown in the UI. Every check that matters runs on the server.
import { STAFF_ROLES } from "@/db/schema";

export type Role = (typeof STAFF_ROLES)[number];
export { STAFF_ROLES };

export type Permission =
  | "viewDashboard"
  | "useSimulator"
  | "editRecords"
  | "generateInsights"
  | "resetDemoData"
  | "manageUsers";

const MATRIX: Record<Permission, readonly Role[]> = {
  viewDashboard: ["officer", "director", "admin"],
  useSimulator: ["officer", "director", "admin"],
  editRecords: ["officer", "admin"],
  generateInsights: ["officer", "director", "admin"],
  resetDemoData: ["admin"],
  manageUsers: ["admin"],
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (STAFF_ROLES as readonly string[]).includes(value);
}

/** true only for a known role that the matrix allows. Unknown or missing roles get nothing. */
export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!isRole(role)) return false;
  return MATRIX[permission].includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  officer: "Officer",
  director: "Director",
  admin: "Admin",
};

/** Neon Auth's own role. Only app admins get "admin", which unlocks Neon Auth's admin API for them. */
export function neonAuthRoleFor(role: Role): "admin" | "user" {
  return role === "admin" ? "admin" : "user";
}

/**
 * App role for a signed-in user. The user_roles row decides. With no row, a user whom the Neon
 * Console marked "admin" counts as admin, so the very first admin can be set up without the app.
 * Anyone else without a row has no role and no access.
 */
export function resolveRole(rowRole: string | null | undefined, neonAuthRole: string | null | undefined): Role | null {
  if (rowRole !== null && rowRole !== undefined) return isRole(rowRole) ? rowRole : null;
  return neonAuthRole === "admin" ? "admin" : null;
}
