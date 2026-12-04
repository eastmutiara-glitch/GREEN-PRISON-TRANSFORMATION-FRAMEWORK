export const SIGN_IN_PATH = "/sign-in";
export const FORGOT_PASSWORD_PATH = "/forgot-password";
export const RESET_PASSWORD_PATH = "/reset-password";

/** Pages a signed-out visitor may open. Every other page needs a session. */
export const PUBLIC_PAGE_PATHS = [SIGN_IN_PATH, FORGOT_PASSWORD_PATH, RESET_PASSWORD_PATH] as const;

/**
 * Neon Auth API paths the browser may reach through /api/auth. Everything else (sign-in, sign-up,
 * admin, delete-user, ...) is refused: staff sign in through the rate-limited server action, and
 * only admins manage accounts, through server actions that check the role first.
 */
const ALLOWED_AUTH_PATHS = new Set(["get-session", "sign-out"]);

export function isAllowedAuthPath(path: readonly string[]): boolean {
  return path.length === 1 && ALLOWED_AUTH_PATHS.has(path[0]);
}

/** Minimum length for a password a staff member chooses (ARCHITECTURE.md D6/D7). */
export const MIN_PASSWORD_LENGTH = 12;
