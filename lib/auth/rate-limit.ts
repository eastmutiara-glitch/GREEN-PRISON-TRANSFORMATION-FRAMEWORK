// Sign-in rate limit (ticket 15, book 4.4). Counts live in Postgres, so every Vercel copy sees the
// same numbers. The email is kept only as a SHA-256 hash.
//
// Each attempt is written BEFORE Neon Auth is asked (as a failure) and marked as a success
// afterwards, so parallel attempts see each other. Limits, per 15 minutes:
// - 5 failures for one email from one network address (stops guessing one account),
// - 20 failures from one network address (stops guessing many accounts),
// - 50 failures for one email from anywhere (caps guessing spread over many addresses, while a
//   single attacker cannot lock a colleague out with only 5 tries).
//
// Limitation: Neon Auth's own URL can be called directly, bypassing this app. That path is
// covered only by Neon's own protections and by 12+ character passwords (ARCHITECTURE.md D6/D7).
import { createHash } from "node:crypto";
import { and, count, eq, gte, lt } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { signInAttempts } from "@/db/schema";

export const WINDOW_MINUTES = 15;
export const MAX_FAILURES_PER_EMAIL_AND_IP = 5;
export const MAX_FAILURES_PER_IP = 20;
export const MAX_FAILURES_PER_EMAIL = 50;
/** Attempt rows are deleted after this long. */
export const KEEP_HOURS = 24;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any>;

export function hashEmail(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

/**
 * The caller's address as set by Vercel's edge. Only Vercel's own header is read: the generic
 * ones could be passed through from the client. Off Vercel (local development) it is ignored
 * unless `trusted`, and the per-address limits then do not apply; only the per-email limit does.
 */
export function clientIp(headers: Headers, trusted: boolean = process.env.VERCEL === "1"): string | null {
  if (!trusted) return null;
  const first = headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  return first ? first.slice(0, 64) : null;
}

export type FailureCounts = { emailAndIp: number; ip: number; email: number };

/** Pure decision. Counts include the attempt being made now. */
export function isLimited(c: FailureCounts): boolean {
  return c.emailAndIp > MAX_FAILURES_PER_EMAIL_AND_IP || c.ip > MAX_FAILURES_PER_IP || c.email > MAX_FAILURES_PER_EMAIL;
}

type Key = { emailHash: string; ip: string | null };

/**
 * Records a new attempt (as failed) and decides whether it may go ahead.
 * Returns the attempt id, or null when the caller is over a limit.
 */
export async function beginSignInAttempt(db: Db, key: Key, now: Date = new Date()): Promise<number | null> {
  await db
    .delete(signInAttempts)
    .where(lt(signInAttempts.createdAt, new Date(now.getTime() - KEEP_HOURS * 3_600_000)));
  const [row] = await db
    .insert(signInAttempts)
    .values({ ...key, succeeded: false, createdAt: now })
    .returning({ id: signInAttempts.id });
  const since = new Date(now.getTime() - WINDOW_MINUTES * 60_000);
  const failed = and(eq(signInAttempts.succeeded, false), gte(signInAttempts.createdAt, since));
  const n = async (where: ReturnType<typeof and>) =>
    (await db.select({ n: count() }).from(signInAttempts).where(where))[0].n;
  const email = await n(and(failed, eq(signInAttempts.emailHash, key.emailHash)));
  const counts: FailureCounts = key.ip
    ? {
        email,
        emailAndIp: await n(and(failed, eq(signInAttempts.emailHash, key.emailHash), eq(signInAttempts.ip, key.ip))),
        ip: await n(and(failed, eq(signInAttempts.ip, key.ip))),
      }
    : // No address known: the email-only count stands in for the per-pair limit.
      { email, emailAndIp: email, ip: 0 };
  return isLimited(counts) ? null : row.id;
}

/** Marks an attempt as successful, so it no longer counts towards any limit. */
export async function markSignInSucceeded(db: Db, id: number): Promise<void> {
  await db.update(signInAttempts).set({ succeeded: true }).where(eq(signInAttempts.id, id));
}
