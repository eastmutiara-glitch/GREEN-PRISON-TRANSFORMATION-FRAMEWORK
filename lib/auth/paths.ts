export const SIGN_IN_PATH = "/sign-in";

/**
 * Neon Auth API paths the browser may reach through /api/auth. Everything else (sign-in, sign-up,
 * admin, delete-user, ...) is refused: staff sign in through the rate-limited server action, and
 * only admins manage accounts, through server actions that check the role first.
 */
const ALLOWED_AUTH_PATHS = new Set(["get-session", "sign-out"]);

export function isAllowedAuthPath(path: readonly string[]): boolean {
  return path.length === 1 && ALLOWED_AUTH_PATHS.has(path[0]);
}
