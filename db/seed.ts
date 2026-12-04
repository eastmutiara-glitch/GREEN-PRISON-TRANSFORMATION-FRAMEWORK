// Loads the 28 synthetic demo days (marked is_demo = true) into the database.
// Development branch only: production is not seeded in ticket 14 (see docs/TICKETS.md).
// Safe to re-run: dates that already have a record are left untouched.
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { dailyRecords } from "./schema";
import { buildDemoSeedRows } from "./seed-data";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyPgDb = PgDatabase<PgQueryResultHKT, any>;

/** Returns how many rows were inserted. */
export async function seedDemo(db: AnyPgDb): Promise<number> {
  const rows = buildDemoSeedRows();
  const inserted = await db
    .insert(dailyRecords)
    .values(rows)
    .onConflictDoNothing({ target: dailyRecords.recordDate })
    .returning({ id: dailyRecords.id });
  return inserted.length;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Point it at the Neon dev branch (never commit it).");
    process.exit(1);
  }
  const { neon } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-http");
  const count = await seedDemo(drizzle(neon(url)));
  console.log(`Seeded ${count} demo day(s); existing dates were left unchanged.`);
}

if (process.argv[1]?.endsWith("seed.ts")) {
  main().catch((e: unknown) => {
    console.error("Seeding failed:", e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
