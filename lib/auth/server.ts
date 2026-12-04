// Server-only Neon Auth instance (D6). NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET come from
// Vercel or .env.local and never reach the browser. If either is missing, sign-in is "not set up"
// and every staff page stays closed (fail closed).
import "server-only";
import { createNeonAuth, type NeonAuth } from "@neon/auth/next/server";

/** How long the signed session cookie may be trusted before Neon Auth is asked again. */
export const SESSION_CACHE_SECONDS = 60;

export function authEnv(env: NodeJS.ProcessEnv = process.env) {
  const baseUrl = env.NEON_AUTH_BASE_URL?.trim();
  const secret = env.NEON_AUTH_COOKIE_SECRET?.trim();
  if (!baseUrl || !secret || secret.length < 32) return null;
  return { baseUrl, secret };
}

export function authConfigured(): boolean {
  return authEnv() !== null;
}

let instance: NeonAuth | null = null;

/** The shared auth instance. Throws if sign-in is not set up; check authConfigured() first. */
export function getAuth(): NeonAuth {
  if (instance) return instance;
  const env = authEnv();
  if (!env) throw new Error("Sign-in is not set up: NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (32+ characters) are required.");
  instance = createNeonAuth({
    baseUrl: env.baseUrl,
    cookies: { secret: env.secret, sessionDataTtl: SESSION_CACHE_SECONDS },
  });
  return instance;
}

type Result<T = unknown> = Promise<{ data: T | null; error: { code?: string; message?: string } | null }>;

/**
 * The Neon Auth Admin API calls this app uses, with types (the SDK types `admin` as unknown).
 * Calls run as the signed-in user, so Neon Auth also requires that user to hold its "admin" role.
 */
export type AdminApi = {
  createUser(input: { email: string; password: string; name: string; role?: "admin" | "user" }): Result<{ user: { id: string } }>;
  setRole(input: { userId: string; role: "admin" | "user" }): Result;
  banUser(input: { userId: string; banReason?: string }): Result;
  unbanUser(input: { userId: string }): Result;
  setUserPassword(input: { userId: string; newPassword: string }): Result;
  revokeUserSessions(input: { userId: string }): Result;
  removeUser(input: { userId: string }): Result;
};

export function getAdminApi(): AdminApi {
  return (getAuth() as unknown as { admin: AdminApi }).admin;
}
