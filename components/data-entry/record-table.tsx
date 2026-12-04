"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { can } from "@/lib/auth/roles";
import { useStaff } from "@/lib/auth/staff-context";
import { divertedKg, totalFoodWasteKg } from "@/lib/calculations";
import { fmtDate, fmtNum } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { useStore } from "@/lib/store";
import type { DailyRecord } from "@/lib/types";

const PAGE = 10;

export function RecordTable({ onEdit }: { onEdit: (r: DailyRecord) => void }) {
  const { records, deleteRecord, resetToDemo } = useStore();
  const [shown, setShown] = useState(PAGE);
  const { t, lang } = useI18n();
  const rt = t.records;
  const day = (iso: string) => fmtDate(iso, true, lang);
  // Reset is admin-only (ARCHITECTURE.md 15.2). Records are still in this browser until ticket 16.
  const canReset = can(useStaff()?.role, "resetDemoData");
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const v = (n: number | null) => (n === null ? "—" : fmtNum(n));

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle>{rt.title}</CardTitle>
          <CardDescription className="mb-0">{rt.summary(records.length)}</CardDescription>
        </div>
        {canReset && (
          <ConfirmDialog
            trigger={<Button variant="outline">{rt.reset}</Button>}
            title={rt.resetTitle}
            description={rt.resetBody(records.length)}
            confirmLabel={rt.resetConfirm}
            onConfirm={resetToDemo}
          />
        )}
      </div>
      {sorted.length === 0 ? (
        <p className="py-8 text-center text-muted">{canReset ? rt.emptyWithReset : rt.empty}</p>
      ) : (
        <div
          className="overflow-x-auto rounded-sm focus-visible:outline-3 focus-visible:outline-gold"
          tabIndex={0}
          role="region"
          aria-label={rt.tableLabel}
        >
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-muted">
                <th scope="col" className="p-2 text-left font-semibold">{rt.colDate}</th>
                <th scope="col" className="p-2 text-right font-semibold">{rt.colFood}</th>
                <th scope="col" className="p-2 text-right font-semibold">{rt.colDiverted}</th>
                <th scope="col" className="p-2 text-right font-semibold">{rt.colRecyclables}</th>
                <th scope="col" className="p-2 text-right font-semibold">{rt.colTrained}</th>
                <th scope="col" className="p-2 text-right font-semibold">{rt.colActions}</th>
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, shown).map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <td className="p-2 whitespace-nowrap">
                    {day(r.date)} {r.isDemo && <Badge variant="demo">{t.common.demo}</Badge>}
                  </td>
                  <td className="p-2 text-right tabular-nums">{fmtNum(totalFoodWasteKg(r))}</td>
                  <td className="p-2 text-right tabular-nums">{fmtNum(divertedKg(r))}</td>
                  <td className="p-2 text-right tabular-nums">{v(r.recyclablesKg)}</td>
                  <td className="p-2 text-right tabular-nums">{v(r.newlyTrainedInmates)}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => onEdit(r)} aria-label={rt.editAria(day(r.date))}>
                      {rt.edit}
                    </Button>{" "}
                    <ConfirmDialog
                      trigger={
                        <Button size="sm" variant="outline" className="text-danger" aria-label={rt.deleteAria(day(r.date))}>
                          {rt.delete}
                        </Button>
                      }
                      title={rt.deleteTitle(day(r.date))}
                      description={rt.deleteBody(fmtNum(totalFoodWasteKg(r)), fmtNum(divertedKg(r)))}
                      confirmLabel={rt.deleteConfirm}
                      onConfirm={() => deleteRecord(r.id)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown < sorted.length && (
        <Button variant="ghost" className="mt-2" onClick={() => setShown((s) => s + PAGE)}>
          {rt.showMore(sorted.length - shown)}
        </Button>
      )}
      <p className="mt-2 text-[13px] text-muted">{rt.browserOnly}</p>
    </Card>
  );
}
