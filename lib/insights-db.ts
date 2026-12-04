// Shared AI insights and the AI request limit, in Postgres (ticket 17). No session checks here:
// the route and server actions check the role first, then call these.
import { and, count, desc, gte, eq, lt } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { aiRequests, insights } from "@/db/schema";
import type { Lang } from "@/lib/i18n/config";
import type { Insight, PresetQuestionId, SavedInsight } from "@/lib/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any>;

/** Live AI requests one person may make per hour, and all staff together per day (cost cap). */
export const AI_PER_USER_PER_HOUR = 10;
export const AI_ALL_USERS_PER_DAY = 100;

type InsightRow = typeof insights.$inferSelect;

function rowToSaved(r: InsightRow): SavedInsight {
  return {
    source: r.source,
    question: r.question as PresetQuestionId | null,
    findings: r.findings,
    recommendations: r.recommendations,
    limitations: r.limitations,
    dataFingerprint: r.dataFingerprint,
    periodFrom: r.periodFrom,
    periodTo: r.periodTo,
    lang: r.lang ?? undefined,
    createdAt: new Date(r.createdAt).toISOString(),
  };
}

/** The newest insight, shown to every staff member, or null. */
export async function latestInsight(db: Db): Promise<SavedInsight | null> {
  const [row] = await db.select().from(insights).orderBy(desc(insights.createdAt), desc(insights.id)).limit(1);
  return row ? rowToSaved(row) : null;
}

export type NewInsight = Insight & {
  source: SavedInsight["source"];
  question: PresetQuestionId | null;
  dataFingerprint: string;
  periodFrom: string | null;
  periodTo: string | null;
  lang: Lang;
};

export async function saveInsight(db: Db, insight: NewInsight, userId: string): Promise<SavedInsight> {
  const [row] = await db
    .insert(insights)
    .values({
      source: insight.source,
      question: insight.question,
      findings: insight.findings,
      recommendations: insight.recommendations,
      limitations: insight.limitations,
      dataFingerprint: insight.dataFingerprint,
      periodFrom: insight.periodFrom,
      periodTo: insight.periodTo,
      lang: insight.lang,
      createdBy: userId,
    })
    .returning();
  return rowToSaved(row);
}

/**
 * Records one live AI request for this user, then decides whether it may go ahead. Written first
 * and counted afterwards, so parallel requests see each other (a race can only refuse too much,
 * never allow too much). A refused request is taken back out, so one person hammering the button
 * cannot use up the shared daily budget for everyone else. Rows older than a day are pruned.
 */
export async function takeAiRequest(db: Db, userId: string, now: Date = new Date()): Promise<boolean> {
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  await db.delete(aiRequests).where(lt(aiRequests.createdAt, dayAgo));
  const [mine] = await db.insert(aiRequests).values({ userId, createdAt: now }).returning({ id: aiRequests.id });
  const [[own], [all]] = await Promise.all([
    db.select({ n: count() }).from(aiRequests).where(and(eq(aiRequests.userId, userId), gte(aiRequests.createdAt, hourAgo))),
    db.select({ n: count() }).from(aiRequests).where(gte(aiRequests.createdAt, dayAgo)),
  ]);
  const allowed = Number(own.n) <= AI_PER_USER_PER_HOUR && Number(all.n) <= AI_ALL_USERS_PER_DAY;
  if (!allowed) await db.delete(aiRequests).where(eq(aiRequests.id, mine.id));
  return allowed;
}

/** True when the newest insight already says the same thing (same data, source, question, language). */
export async function sameAsLatest(
  db: Db,
  key: { source: SavedInsight["source"]; question: PresetQuestionId | null; dataFingerprint: string; lang: Lang },
): Promise<SavedInsight | null> {
  const cur = await latestInsight(db);
  if (!cur) return null;
  return cur.source === key.source &&
    cur.question === key.question &&
    cur.dataFingerprint === key.dataFingerprint &&
    (cur.lang ?? "en") === key.lang
    ? cur
    : null;
}
