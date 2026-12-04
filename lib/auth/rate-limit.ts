// Sign-in rate limit (ticket 15, book 4.4). Counts live in Postgres, so every Vercel copy sees the
// same numbers. Only failed attempts count. The email is kept only as a SHA-256 hash.
import { createHash } from "node:crypto";
import { and, count, eq, gte, lt } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { signInAttempts } from "@/db/schema";

export const WINDOW_MINUTES = 15;
/** Failed attempts allowed for one email address in the window. */
export const MAX_FAILURES_PER_EMAIL = 5;
/** Failed attempts allowed from one network address in the window (several staff may share one). */
export const MAX_FAILURES_PER_IP = 20;
/** Attempt rows are deleted after this long. */
export const KEEP_HOURS = 24;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any>;

export function hashEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

/** The caller's address as set by Vercel. null if unknown (then only the email limit applies). */
export function clientIp(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 64);
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first ? first.slice(0, 64) : null;
}

/** Pure decision, so it can be tested without a database. */
export function isLimited(emailFailures: number, ipFailures: number): boolean {
  return emailFailures >= MAX_FAILURES_PER_EMAIL || ipFailures >= MAX_FAILURES_PER_IP;
}

export async function signInAllowed(
  db: Db,
  key: { emailHash: string; ip: string | null },
  now: Date = new Date(),
): Promise<boolean> {
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60_000);
  const failed = and(eq(signInAttempts.succeeded, false), gte(signInAttempts.createdAt, since));
  const [byEmail] = await db
    .select({ n: count() })
    .from(signInAttempts)
    .where(and(failed, eq(signInAttempts.emailHash, key.emailHash)));
  let ipFailures = 0;
  if (key.ip) {
    const [byIp] = await db
      .select({ n: count() })
      .from(signInAttempts)
      .where(and(failed, eq(signInAttempts.ip, key.ip)));
    ipFailures = byIp.n;
  }
  return !isLimited(byEmail.n, ipFailures);
}

export async function recordSignInAttempt(
  db: Db,
  attempt: { emailHash: string; ip: string | null; succeeded: boolean },
  now: Date = new Date(),
): Promise<void> {
  await db.insert(signInAttempts).values({ ...attempt, createdAt: now });
  await db
    .delete(signInAttempts)
    .where(lt(signInAttempts.createdAt, new Date(now.getTime() - KEEP_HOURS * 3_600_000)));
}
