// Staff accounts as the admin page sees them: Neon Auth's user table joined to the app role.
// Only name, email, role and status are read. No inmate data exists anywhere in these tables.
import { sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { userRoles } from "@/db/schema";
import type { Role } from "./roles";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any>;

export type StaffAccount = {
  userId: string;
  name: string;
  email: string;
  /** App role from user_roles; null = no role yet (no access). */
  role: string | null;
  /** Neon Auth's own role ("admin" or "user"). */
  authRole: string | null;
  disabled: boolean;
  createdAt: string;
};

type Row = {
  user_id: string;
  name: string | null;
  email: string;
  role: string | null;
  auth_role: string | null;
  banned: boolean | null;
  created_at: string | Date;
};

export async function listStaffAccounts(db: Db): Promise<StaffAccount[]> {
  const result = await db.execute(sql`
    SELECT u.id::text AS user_id, u.name, u.email, r.role, u.role AS auth_role, u.banned,
           u."createdAt" AS created_at
    FROM neon_auth."user" u
    LEFT JOIN ${userRoles} r ON r.user_id = u.id::text
    ORDER BY u."createdAt", u.email
    LIMIT 500`);
  const rows = ((result as { rows?: Row[] }).rows ?? (result as unknown as Row[])) as Row[];
  return rows.map((r) => ({
    userId: r.user_id,
    name: r.name ?? "",
    email: r.email,
    role: r.role,
    authRole: r.auth_role,
    disabled: r.banned === true,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

/** Sets (or replaces) a user's app role. */
export async function upsertRole(db: Db, userId: string, role: Role, by: string): Promise<void> {
  const now = new Date();
  await db
    .insert(userRoles)
    .values({ userId, role, updatedBy: by, updatedAt: now })
    .onConflictDoUpdate({ target: userRoles.userId, set: { role, updatedBy: by, updatedAt: now } });
}


/**
 * Live access facts for one account, read from the database on every request, so a role change
 * or a disabled account takes effect at once (the session cookie itself is cached for up to a minute).
 * null = no such account.
 */
export async function getAccountAccess(
  db: Db,
  userId: string,
): Promise<{ role: string | null; authRole: string | null; disabled: boolean } | null> {
  const result = await db.execute(sql`
    SELECT r.role, u.role AS auth_role, u.banned
    FROM neon_auth."user" u
    LEFT JOIN ${userRoles} r ON r.user_id = u.id::text
    WHERE u.id::text = ${userId}`);
  const rows = ((result as { rows?: Row[] }).rows ?? (result as unknown as Row[])) as Pick<Row, "role" | "auth_role" | "banned">[];
  const r = rows[0];
  return r ? { role: r.role, authRole: r.auth_role, disabled: r.banned === true } : null;
}

/** Number of enabled accounts with the admin app role (Neon Console admins without a row included). */
export async function countActiveAdmins(db: Db): Promise<number> {
  const result = await db.execute(sql`
    SELECT count(*)::int AS n
    FROM neon_auth."user" u
    LEFT JOIN ${userRoles} r ON r.user_id = u.id::text
    WHERE coalesce(u.banned, false) = false
      AND (r.role = 'admin' OR (r.role IS NULL AND u.role = 'admin'))`);
  const rows = ((result as { rows?: { n: number }[] }).rows ?? (result as unknown as { n: number }[])) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}
