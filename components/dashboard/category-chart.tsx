"use client";

import { Bar, BarChart, LabelList, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { CATEGORY_LABELS, FOOD_CATEGORIES } from "@/lib/assumptions";
import { categoryTotalsKg } from "@/lib/calculations";
import { fmtNum } from "@/lib/format";
import type { DailyRecord } from "@/lib/types";

export function CategoryChart({ records }: { records: DailyRecord[] }) {
  const totals = categoryTotalsKg(records);
  const sum = FOOD_CATEGORIES.reduce((a, c) => a + totals[c], 0);
  const data = FOOD_CATEGORIES.map((c) => ({ name: CATEGORY_LABELS[c], kg: totals[c] })).sort((a, b) => b.kg - a.kg);
  return (
    <>
      <figure className="h-52" aria-label="Bar chart of food waste by category">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 72, bottom: 4, left: 8 }}>
            <XAxis type="number" hide />
            <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 13, fill: "#13233a" }} axisLine={false} tickLine={false} />
            <Bar dataKey="kg" fill="#13804f" radius={[0, 4, 4, 0]} isAnimationActive={false}>
              <LabelList dataKey="kg" position="right" formatter={(v) => `${fmtNum(Number(v))} kg`} style={{ fontSize: 13, fill: "#13233a" }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <figcaption className="sr-only">
          {data.map((d) => `${d.name}: ${fmtNum(d.kg)} kg`).join("; ")}
        </figcaption>
      </figure>
      {sum > 0 && (
        <p className="text-[13px] text-muted">
          Share of total: {data.map((d) => `${d.name} ${Math.round((d.kg / sum) * 100)}%`).join(" · ")}
        </p>
      )}
    </>
  );
}

export function topCategory(records: DailyRecord[]) {
  const totals = categoryTotalsKg(records);
  const sum = FOOD_CATEGORIES.reduce((a, c) => a + totals[c], 0);
  const top = FOOD_CATEGORIES.reduce((a, c) => (totals[c] > totals[a] ? c : a), FOOD_CATEGORIES[0]);
  return { label: CATEGORY_LABELS[top], share: sum ? totals[top] / sum : 0 };
}
