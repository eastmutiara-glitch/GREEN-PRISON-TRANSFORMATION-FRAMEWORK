// What an insight is built from: the shared records, aggregated on the server (ticket 17), so the
// browser can neither send made-up figures to the AI nor store an insight for data that does not exist.
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { DEFAULT_EMISSIONS_FACTOR_T_PER_T } from "@/lib/assumptions";
import { aggregateForAI, type AggregatedMetrics } from "@/lib/calculations";
import { fingerprint } from "@/lib/fingerprint";
import { listRecords } from "@/lib/records-db";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = PgDatabase<PgQueryResultHKT, any>;

export async function insightSource(db: Db): Promise<{ metrics: AggregatedMetrics; dataFingerprint: string } | null> {
  const records = await listRecords(db);
  const metrics = aggregateForAI(records, DEFAULT_EMISSIONS_FACTOR_T_PER_T);
  return metrics ? { metrics, dataFingerprint: fingerprint(records) } : null;
}
