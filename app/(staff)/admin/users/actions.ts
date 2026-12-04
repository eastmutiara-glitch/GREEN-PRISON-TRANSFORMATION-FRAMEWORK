"use server";
// Staff account management. Admin only: every action checks the session and the role first.
// Accounts live in Neon Auth; the app role (officer, director, admin) lives in user_roles.
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import { countActiveAdmins, getAccountAccess, upsertRole } from "@/lib/auth/accounts";
import { neonAuthRoleFor, resolveRole, STAFF_ROLES } from "@/lib/auth/roles";
import { getAdminApi } from "@/lib/auth/server";
import { checkAccess } from "@/lib/auth/staff";

export type ActionState = { ok: boolean; message: string } | null;

const PAGE = "/admin/users";
const password = z
  .string()
  .min(12, "Use at least 12 characters for the password.")
  .max(128, "Use at most 128 characters for the password.");
const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address."));
const role = z.enum(STAFF_ROLES, "Choose a role.");
const userId = z.string().trim().min(1).max(100);

const createSchema = z.object({ name: z.string().trim().min(1, "Enter a name.").max(100), email, password, role });
const roleSchema = z.object({ userId, role });
const disableSchema = z.object({ userId, disabled: z.enum(["true", "false"]) });
const passwordSchema = z.object({ userId, password });

function denied(reason: "signed-out" | "no-role" | "forbidden"): ActionState {
  return { ok: false, message: reason === "signed-out" ? "Your session has ended. Sign in again." : "Only an admin can manage staff accounts." };
}

function firstIssue(e: z.ZodError): string {
  return e.issues[0]?.message ?? "Check the form and try again.";
}

function failed(where: string, e: unknown): ActionState {
  const ref = crypto.randomUUID().slice(0, 8);
  const o = (e ?? {}) as { name?: string; code?: string; status?: number };
  // Never log form data (passwords): only the error's type.
  console.error(`[admin-users ${where} ${ref}]`, { name: o.name, code: o.code, status: o.status });
  return { ok: false, message: `That did not work because of a server problem. Try again. (ref ${ref})` };
}

function upstreamMessage(error: unknown): string {
  const code = String((error as { code?: string })?.code ?? "").toUpperCase();
  if (code.includes("EXIST")) return "An account with this email already exists.";
  if (code.includes("PASSWORD")) return "That password is not accepted. Use 12 to 128 characters.";
  return "The sign-in service refused the change. Try again, or check the account in the Neon Console.";
}

const form = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, fd.get(k) ?? undefined]));

export async function createStaffAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(access.reason);
  const parsed = createSchema.safeParse(form(fd, ["name", "email", "password", "role"]));
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const v = parsed.data;
  const admin = getAdminApi();
  let newId: string | null = null;
  try {
    // Created with Neon's plain "user" role; the admin flag is added only after the app role is saved.
    const { data, error } = await admin.createUser({ email: v.email, password: v.password, name: v.name, role: "user" });
    if (error || !data?.user?.id) return { ok: false, message: upstreamMessage(error) };
    newId = data.user.id;
    await upsertRole(getDb(), newId, v.role, access.staff.userId);
    if (v.role === "admin") {
      const { error: roleError } = await admin.setRole({ userId: newId, role: "admin" });
      if (roleError) {
        return { ok: true, message: `Account created for ${v.email} with the admin role, but the sign-in service did not set its admin flag, so they cannot manage accounts yet. Save their role again to retry.` };
      }
    }
  } catch (e) {
    // Do not leave an account without a role behind.
    if (newId) await admin.removeUser({ userId: newId }).catch(() => undefined);
    return failed("create", e);
  }
  revalidatePath(PAGE);
  return { ok: true, message: `Account created for ${v.email}. Give them the password in person and ask them to keep it private.` };
}

export async function setRoleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(access.reason);
  const parsed = roleSchema.safeParse(form(fd, ["userId", "role"]));
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const v = parsed.data;
  if (v.userId === access.staff.userId && v.role !== "admin") {
    return { ok: false, message: "You cannot remove your own admin role. Ask another admin to do it." };
  }
  try {
    const db = getDb();
    const target = await getAccountAccess(db, v.userId);
    if (!target) return { ok: false, message: "That account no longer exists. Reload the page." };
    const wasAdmin = resolveRole(target.role, target.authRole) === "admin" && !target.disabled;
    if (wasAdmin && v.role !== "admin" && (await countActiveAdmins(db)) <= 1) {
      return { ok: false, message: "This is the last admin. Make someone else an admin first." };
    }
    // The app role decides access, so it is saved first.
    await upsertRole(db, v.userId, v.role, access.staff.userId);
    const { error } = await getAdminApi().setRole({ userId: v.userId, role: neonAuthRoleFor(v.role) });
    if (error) return { ok: false, message: `Role saved, but the sign-in service did not update its admin flag. ${upstreamMessage(error)}` };
  } catch (e) {
    return failed("role", e);
  }
  revalidatePath(PAGE);
  return { ok: true, message: "Role updated. It applies on the user's next page load." };
}

export async function setDisabledAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(access.reason);
  const parsed = disableSchema.safeParse(form(fd, ["userId", "disabled"]));
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const v = parsed.data;
  if (v.userId === access.staff.userId) return { ok: false, message: "You cannot disable your own account." };
  try {
    if (v.disabled === "true") {
      const db = getDb();
      const target = await getAccountAccess(db, v.userId);
      if (!target) return { ok: false, message: "That account no longer exists. Reload the page." };
      if (resolveRole(target.role, target.authRole) === "admin" && !target.disabled && (await countActiveAdmins(db)) <= 1) {
        return { ok: false, message: "This is the last admin. Make someone else an admin first." };
      }
    }
    const admin = getAdminApi();
    const { error } =
      v.disabled === "true"
        ? await admin.banUser({ userId: v.userId, banReason: "Disabled by a GREENPRISON AI admin" })
        : await admin.unbanUser({ userId: v.userId });
    if (error) return { ok: false, message: upstreamMessage(error) };
    if (v.disabled === "true") await admin.revokeUserSessions({ userId: v.userId });
  } catch (e) {
    return failed("disable", e);
  }
  revalidatePath(PAGE);
  return { ok: true, message: v.disabled === "true" ? "Account disabled and signed out everywhere." : "Account enabled." };
}

export async function setPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(access.reason);
  const parsed = passwordSchema.safeParse(form(fd, ["userId", "password"]));
  if (!parsed.success) return { ok: false, message: firstIssue(parsed.error) };
  const v = parsed.data;
  try {
    const admin = getAdminApi();
    const { error } = await admin.setUserPassword({ userId: v.userId, newPassword: v.password });
    if (error) return { ok: false, message: upstreamMessage(error) };
    if (v.userId !== access.staff.userId) await admin.revokeUserSessions({ userId: v.userId });
  } catch (e) {
    return failed("password", e);
  }
  return { ok: true, message: "New password set. The user has been signed out and must use the new password." };
}
