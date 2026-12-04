/** Today's date (YYYY-MM-DD) in Malaysia, where the records are kept. Servers run in UTC. */
export function malaysiaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kuala_Lumpur" }).format(now);
}
