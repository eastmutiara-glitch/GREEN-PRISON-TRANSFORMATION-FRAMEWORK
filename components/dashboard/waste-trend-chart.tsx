"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BASELINE_DAILY_KG } from "@/lib/assumptions";
import { totalFoodWasteKg } from "@/lib/calculations";
import { fmtDate, fmtNum } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { DailyRecord } from "@/lib/types";

export function WasteTrendChart({ records }: { records: DailyRecord[] }) {
  const { t, lang } = useI18n();
  const c = t.charts;
  const data = records.map((r) => ({ date: r.date, label: fmtDate(r.date, false, lang), total: totalFoodWasteKg(r) }));
  const max = Math.max(BASELINE_DAILY_KG, ...data.map((d) => d.total));
  return (
    <figure className="h-72" aria-label={c.trendAria(data.length, fmtNum(BASELINE_DAILY_KG))}>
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
            formatter={(v) => [`${fmtNum(Number(v))} kg`, c.foodWaste]}
            labelFormatter={(_, p) => (p?.[0]?.payload?.date ? fmtDate(p[0].payload.date, true, lang) : "")}
          />
          <ReferenceLine
            y={BASELINE_DAILY_KG}
            stroke="#b8860b"
            strokeDasharray="6 5"
            strokeWidth={2}
            label={{ value: c.baselineLine(fmtNum(BASELINE_DAILY_KG)), position: "insideTopRight", fill: "#6b4e05", fontSize: 12, fontWeight: 600 }}
          />
          <Line type="monotone" dataKey="total" stroke="#13804f" strokeWidth={2.5} dot={data.length <= 14} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
      <div className="sr-only">
      <table>
        <caption>{c.tableCaption}</caption>
        <thead>
          <tr>
            <th scope="col">{c.date}</th>
            <th scope="col">{c.foodWasteKg}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.date}>
              <td>{fmtDate(d.date, true, lang)}</td>
              <td>{fmtNum(d.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}
