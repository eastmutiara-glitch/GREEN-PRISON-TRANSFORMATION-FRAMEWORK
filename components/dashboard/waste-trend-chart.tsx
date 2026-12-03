"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BASELINE_DAILY_KG } from "@/lib/assumptions";
import { totalFoodWasteKg } from "@/lib/calculations";
import { fmtDate, fmtNum } from "@/lib/format";
import type { DailyRecord } from "@/lib/types";

export function WasteTrendChart({ records }: { records: DailyRecord[] }) {
  const data = records.map((r) => ({ date: r.date, label: fmtDate(r.date, false), total: totalFoodWasteKg(r) }));
  const max = Math.max(BASELINE_DAILY_KG, ...data.map((d) => d.total));
  return (
    <figure className="h-72" aria-label={`Line chart of daily food waste for ${data.length} days, against the ${BASELINE_DAILY_KG} kg/day preliminary baseline`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 18, right: 16, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="#e3e9f0" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#56657a" }} minTickGap={24} />
          <YAxis
            domain={[0, Math.ceil(max / 100) * 100]}
            tick={{ fontSize: 12, fill: "#56657a" }}
            width={48}
            tickFormatter={(v: number) => fmtNum(v)}
          />
          <Tooltip
            formatter={(v) => [`${fmtNum(Number(v))} kg`, "Food waste"]}
            labelFormatter={(_, p) => (p?.[0]?.payload?.date ? fmtDate(p[0].payload.date) : "")}
          />
          <ReferenceLine
            y={BASELINE_DAILY_KG}
            stroke="#b8860b"
            strokeDasharray="6 5"
            strokeWidth={2}
            label={{ value: `Baseline ${BASELINE_DAILY_KG} kg`, position: "insideTopRight", fill: "#6b4e05", fontSize: 12, fontWeight: 600 }}
          />
          <Line type="monotone" dataKey="total" stroke="#13804f" strokeWidth={2.5} dot={data.length <= 14} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <div className="sr-only">
      <table>
        <caption>Daily food waste in kg</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Food waste (kg)</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{fmtDate(d.date)}</td>
              <td>{fmtNum(d.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}
