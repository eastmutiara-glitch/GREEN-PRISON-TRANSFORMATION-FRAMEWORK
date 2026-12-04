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
import { useStore } from "@/lib/store";
import type { DailyRecord } from "@/lib/types";

const PAGE = 10;

export function RecordTable({ onEdit }: { onEdit: (r: DailyRecord) => void }) {
  const { records, deleteRecord, resetToDemo } = useStore();
  const [shown, setShown] = useState(PAGE);
  // Reset is admin-only (ARCHITECTURE.md 15.2). Records are still in this browser until ticket 16.
  const canReset = can(useStaff()?.role, "resetDemoData");
  const sorted = [...records].sort((a, b) => b.date.localeCompare(a.date));
  const v = (n: number | null) => (n === null ? "—" : fmtNum(n));

  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle>Records</CardTitle>
          <CardDescription className="mb-0">{records.length} record{records.length === 1 ? "" : "s"} · newest first · — means not recorded</CardDescription>
        </div>
        {canReset && (
          <ConfirmDialog
            trigger={<Button variant="outline">Reset to sample data</Button>}
            title="Reset to sample data?"
            description={`All ${records.length} records in this browser, including your changes, will be replaced with the 28-day demonstration dataset. The latest AI insight will be cleared.`}
            confirmLabel="Reset data"
            onConfirm={resetToDemo}
          />
        )}
      </div>
      {sorted.length === 0 ? (
        <p className="py-8 text-center text-muted">{canReset ? "No records yet. Add one with the form, or reset to sample data." : "No records yet. Add one with the form."}</p>
      ) : (
        <div
          className="overflow-x-auto rounded-sm focus-visible:outline-3 focus-visible:outline-gold"
          tabIndex={0}
          role="region"
          aria-label="Records table"
        >
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100 text-muted">
                <th scope="col" className="p-2 text-left font-semibold">Date</th>
                <th scope="col" className="p-2 text-right font-semibold">Food kg</th>
                <th scope="col" className="p-2 text-right font-semibold">Diverted kg</th>
                <th scope="col" className="p-2 text-right font-semibold">Recycl. kg</th>
                <th scope="col" className="p-2 text-right font-semibold">Trained</th>
                <th scope="col" className="p-2 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, shown).map((r) => (
                <tr key={r.id} className="border-b border-line">
                  <td className="p-2 whitespace-nowrap">
                    {fmtDate(r.date)} {r.isDemo && <Badge variant="demo">Demo</Badge>}
                  </td>
                  <td className="p-2 text-right tabular-nums">{fmtNum(totalFoodWasteKg(r))}</td>
                  <td className="p-2 text-right tabular-nums">{fmtNum(divertedKg(r))}</td>
                  <td className="p-2 text-right tabular-nums">{v(r.recyclablesKg)}</td>
                  <td className="p-2 text-right tabular-nums">{v(r.newlyTrainedInmates)}</td>
                  <td className="p-2 text-right whitespace-nowrap">
                    <Button size="sm" variant="outline" onClick={() => onEdit(r)} aria-label={`Edit record for ${fmtDate(r.date)}`}>
                      Edit
                    </Button>{" "}
                    <ConfirmDialog
                      trigger={
                        <Button size="sm" variant="outline" className="text-danger" aria-label={`Delete record for ${fmtDate(r.date)}`}>
                          Delete
                        </Button>
                      }
                      title={`Delete the record for ${fmtDate(r.date)}?`}
                      description={`This removes ${fmtNum(totalFoodWasteKg(r))} kg of food waste and ${fmtNum(divertedKg(r))} kg diverted from the totals. KPIs and charts will update. This cannot be undone.`}
                      confirmLabel="Delete record"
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
          Show more ({sorted.length - shown} more)
        </Button>
      )}
      <p className="mt-2 text-[13px] text-muted">Saved in this browser only. Clearing browser data deletes these records.</p>
    </Card>
  );
}
