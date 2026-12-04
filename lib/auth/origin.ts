import "server-only";

/**
 * This deployment's own web address, for links in emails (for example the set-password link).
 * On Vercel it comes from Vercel's own settings, never from request headers, so a forged Host or
 * X-Forwarded-Host header cannot point a reset link at another site (ticket 18 review). Only local
 * development falls back to the request's Host header.
 */
export function requestOrigin(headers: Headers, env: NodeJS.ProcessEnv = process.env): string | null {
  const fixed =
    env.VERCEL_ENV === "production"
      ? env.VERCEL_PROJECT_PRODUCTION_URL
      : env.VERCEL_ENV
        ? (env.VERCEL_BRANCH_URL ?? env.VERCEL_URL)
        : undefined;
  if (env.VERCEL_ENV) return fixed && /^[a-z0-9.-]+$/i.test(fixed) ? `https://${fixed}` : null;
  const host = headers.get("host")?.trim();
  if (!host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return null;
  return `http://${host}`;
}
