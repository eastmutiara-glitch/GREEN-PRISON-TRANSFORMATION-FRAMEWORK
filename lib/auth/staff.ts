// The one place pages, server actions and routes ask "who is this and what may they do?"
// (Data Access Layer, book 2.2). Every check runs on the server.
import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getDb } from "@/db/client";
import { getAccountAccess } from "./accounts";
import { can, resolveRole, type Permission, type Role } from "./roles";
import { authConfigured, getAuth } from "./server";

export type Staff = { userId: string; name: string; email: string; role: Role };

type SignedIn = { userId: string; name: string; email: string; role: Role | null };

/** The signed-in user and their role, or null when signed out, banned or sign-in is not set up. */
export async function getSignedIn(): Promise<SignedIn | null> {
  await connection(); // per-request only: never during prerendering
  if (!authConfigured()) return null;
  const { data } = await getAuth().getSession();
  const user = data?.user as
    | { id: string; name?: string | null; email: string; role?: string | null; banned?: boolean | null }
    | undefined;
  if (!user || user.banned) return null;
  // Role and disabled flag are read live, not from the cached session.
  const live = await getAccountAccess(getDb(), user.id);
  if (!live || live.disabled) return null;
  return { userId: user.id, name: user.name || user.email, email: user.email, role: resolveRole(live.role, live.authRole) };
}

export type AccessResult =
  | { ok: true; staff: Staff }
  | { ok: false; reason: "signed-out" | "no-role" | "forbidden" };

/** For server actions and routes: never throws for a normal denial, so callers return a clean error. */
export async function checkAccess(permission: Permission): Promise<AccessResult> {
  const who = await getSignedIn();
  if (!who) return { ok: false, reason: "signed-out" };
  if (!who.role) return { ok: false, reason: "no-role" };
  if (!can(who.role, permission)) return { ok: false, reason: "forbidden" };
  return { ok: true, staff: { ...who, role: who.role } };
}

/** For pages: sends signed-out users to sign-in; otherwise returns the staff member or why they are refused. */
export async function requirePage(permission: Permission): Promise<Staff | "no-role" | "forbidden"> {
  const result = await checkAccess(permission);
  if (result.ok) return result.staff;
  if (result.reason === "signed-out") redirect("/sign-in");
  return result.reason;
}
