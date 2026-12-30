// Generates data/demo.json: 28 days of SYNTHETIC demonstration data.
// Deterministic (seeded) so the dataset is reproducible. Not real Kajang data.
import { writeFileSync } from "node:fs";

let seed = 20261101;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r1 = (n) => Math.round(n * 10) / 10;
const records = [];
for (let i = 0; i < 28; i++) {
  const trend = 1 - (0.12 * i) / 27; // waste falls ~12% over the period
  const j = () => 0.92 + rnd() * 0.16;
  // Same made-up mix as before, scaled so day 1 is near the 1,053 kg baseline (416+332+222+83).
  const veg = r1(416 * trend * j());
  const fish = r1(332 * trend * j());
  const rice = r1(222 * trend * j());
  const left = r1(83 * trend * j());
  const total = veg + fish + rice + left;
  const day = String(i + 1).padStart(2, "0");
  const trainingDays = { 4: 10, 11: 12, 18: 14, 25: 12 };
  records.push({
    id: `demo-2026-11-${day}`,
    date: `2026-11-${day}`,
    vegetablePrepKg: veg,
    fishPrepKg: fish,
    riceKg: rice,
    leftoverVegKg: left,
    compostedKg: r1(total * (0.28 + (0.12 * i) / 27) * j()),
    otherFoodRecoveryKg: r1(total * 0.03 * j()),
    recyclablesKg: r1(40 + rnd() * 25),
    avoidedExpenditureRm: Math.round(150 + rnd() * 120),
    interventionCostRm: Math.round(95 + rnd() * 20),
    newlyTrainedInmates: trainingDays[i + 1] ?? 0,
    isDemo: true,
    updatedAt: "2026-12-01T00:00:00.000Z",
  });
}
writeFileSync(
  new URL("../data/demo.json", import.meta.url),
  JSON.stringify({ note: "SYNTHETIC DEMONSTRATION DATA. Not actual Kajang Prison results.", records }, null, 2) + "\n",
);
console.log(`Wrote ${records.length} demo records`);
