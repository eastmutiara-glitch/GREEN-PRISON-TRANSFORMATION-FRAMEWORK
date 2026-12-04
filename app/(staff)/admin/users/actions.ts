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
import { messages, translateKnown, type Messages } from "@/lib/i18n/messages";
import { getLang } from "@/lib/i18n/server";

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

type AdminText = Messages["admin"];

/** The admin texts in the language this admin chose, plus a translator for the Zod messages above. */
async function texts() {
  const lang = await getLang();
  return { a: messages(lang).admin, tr: (m: string) => translateKnown(m, lang) };
}

function denied(a: AdminText, reason: "signed-out" | "no-role" | "forbidden"): ActionState {
  return { ok: false, message: reason === "signed-out" ? a.sessionEnded : a.adminOnly };
}

function firstIssue(a: AdminText, tr: (m: string) => string, e: z.ZodError): string {
  const m = e.issues[0]?.message;
  return m ? tr(m) : a.checkForm;
}

function failed(a: AdminText, where: string, e: unknown): ActionState {
  const ref = crypto.randomUUID().slice(0, 8);
  const o = (e ?? {}) as { name?: string; code?: string; status?: number };
  // Never log form data (passwords): only the error's type.
  console.error(`[admin-users ${where} ${ref}]`, { name: o.name, code: o.code, status: o.status });
  return { ok: false, message: a.serverProblem(ref) };
}

function upstreamMessage(a: AdminText, error: unknown): string {
  const code = String((error as { code?: string })?.code ?? "").toUpperCase();
  if (code.includes("EXIST")) return a.emailExists;
  if (code.includes("PASSWORD")) return a.passwordRefused;
  return a.upstreamRefused;
}

const form = (fd: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, fd.get(k) ?? undefined]));

export async function createStaffAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { a, tr } = await texts();
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(a, access.reason);
  const parsed = createSchema.safeParse(form(fd, ["name", "email", "password", "role"]));
  if (!parsed.success) return { ok: false, message: firstIssue(a, tr, parsed.error) };
  const v = parsed.data;
  const admin = getAdminApi();
  let newId: string | null = null;
  try {
    // Created with Neon's plain "user" role; the admin flag is added only after the app role is saved.
    const { data, error } = await admin.createUser({ email: v.email, password: v.password, name: v.name, role: "user" });
    if (error || !data?.user?.id) return { ok: false, message: upstreamMessage(a, error) };
    newId = data.user.id;
    await upsertRole(getDb(), newId, v.role, access.staff.userId);
    if (v.role === "admin") {
      const { error: roleError } = await admin.setRole({ userId: newId, role: "admin" });
      if (roleError) {
        return { ok: true, message: a.createdAdminFlagFailed(v.email) };
      }
    }
  } catch (e) {
    // Do not leave an account without a role behind.
    if (newId) await admin.removeUser({ userId: newId }).catch(() => undefined);
    return failed(a, "create", e);
  }
  revalidatePath(PAGE);
  return { ok: true, message: a.created(v.email) };
}

export async function setRoleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { a, tr } = await texts();
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(a, access.reason);
  const parsed = roleSchema.safeParse(form(fd, ["userId", "role"]));
  if (!parsed.success) return { ok: false, message: firstIssue(a, tr, parsed.error) };
  const v = parsed.data;
  if (v.userId === access.staff.userId && v.role !== "admin") {
    return { ok: false, message: a.cannotDemoteSelf };
  }
  try {
    const db = getDb();
    const target = await getAccountAccess(db, v.userId);
    if (!target) return { ok: false, message: a.accountGone };
    const wasAdmin = resolveRole(target.role, target.authRole) === "admin" && !target.disabled;
    if (wasAdmin && v.role !== "admin" && (await countActiveAdmins(db)) <= 1) {
      return { ok: false, message: a.lastAdmin };
    }
    // The app role decides access, so it is saved first.
    await upsertRole(db, v.userId, v.role, access.staff.userId);
    const { error } = await getAdminApi().setRole({ userId: v.userId, role: neonAuthRoleFor(v.role) });
    if (error) return { ok: false, message: a.roleSavedFlagFailed(upstreamMessage(a, error)) };
  } catch (e) {
    return failed(a, "role", e);
  }
  revalidatePath(PAGE);
  return { ok: true, message: a.roleUpdated };
}

export async function setDisabledAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { a, tr } = await texts();
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(a, access.reason);
  const parsed = disableSchema.safeParse(form(fd, ["userId", "disabled"]));
  if (!parsed.success) return { ok: false, message: firstIssue(a, tr, parsed.error) };
  const v = parsed.data;
  if (v.userId === access.staff.userId) return { ok: false, message: a.cannotDisableSelf };
  try {
    if (v.disabled === "true") {
      const db = getDb();
      const target = await getAccountAccess(db, v.userId);
      if (!target) return { ok: false, message: a.accountGone };
      if (resolveRole(target.role, target.authRole) === "admin" && !target.disabled && (await countActiveAdmins(db)) <= 1) {
        return { ok: false, message: a.lastAdmin };
      }
    }
    const admin = getAdminApi();
    const { error } =
      v.disabled === "true"
        ? await admin.banUser({ userId: v.userId, banReason: "Disabled by a GREENPRISON AI admin" })
        : await admin.unbanUser({ userId: v.userId });
    if (error) return { ok: false, message: upstreamMessage(a, error) };
    if (v.disabled === "true") await admin.revokeUserSessions({ userId: v.userId });
  } catch (e) {
    return failed(a, "disable", e);
  }
  revalidatePath(PAGE);
  return { ok: true, message: v.disabled === "true" ? a.disabledDone : a.enabledDone };
}

export async function setPasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { a, tr } = await texts();
  const access = await checkAccess("manageUsers");
  if (!access.ok) return denied(a, access.reason);
  const parsed = passwordSchema.safeParse(form(fd, ["userId", "password"]));
  if (!parsed.success) return { ok: false, message: firstIssue(a, tr, parsed.error) };
  const v = parsed.data;
  try {
    const admin = getAdminApi();
    const { error } = await admin.setUserPassword({ userId: v.userId, newPassword: v.password });
    if (error) return { ok: false, message: upstreamMessage(a, error) };
    if (v.userId !== access.staff.userId) await admin.revokeUserSessions({ userId: v.userId });
  } catch (e) {
    return failed(a, "password", e);
  }
  return { ok: true, message: a.passwordSet };
}
