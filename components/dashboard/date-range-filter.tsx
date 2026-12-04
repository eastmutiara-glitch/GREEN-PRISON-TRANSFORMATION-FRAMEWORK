"use client";

import { Input, Label, Select } from "@/components/ui/input";
import type { RangePreset } from "@/lib/date-range";
import { useI18n } from "@/lib/i18n/client";
import type { DateRange } from "@/lib/types";

export function DateRangeFilter({
  preset,
  custom,
  onPreset,
  onCustom,
}: {
  preset: RangePreset;
  custom: DateRange;
  onPreset: (p: RangePreset) => void;
  onCustom: (r: DateRange) => void;
}) {
  const { t } = useI18n();
  const r = t.range;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-56">
        <Label htmlFor="range">{r.label}</Label>
        <Select id="range" value={preset} onChange={(e) => onPreset(e.target.value as RangePreset)}>
          <option value="7">{r.last7}</option>
          <option value="14">{r.last14}</option>
          <option value="28">{r.last28}</option>
          <option value="all">{r.all}</option>
          <option value="custom">{r.custom}</option>
        </Select>
      </div>
      {preset === "custom" && (
        <>
          <div>
            <Label htmlFor="from">{r.from}</Label>
            <Input id="from" type="date" value={custom.from ?? ""} onChange={(e) => onCustom({ ...custom, from: e.target.value || null })} />
          </div>
          <div>
            <Label htmlFor="to">{r.to}</Label>
            <Input id="to" type="date" value={custom.to ?? ""} onChange={(e) => onCustom({ ...custom, to: e.target.value || null })} />
          </div>
          {custom.from && custom.to && custom.from > custom.to && (
            <p role="alert" className="basis-full text-[13px] text-danger">
              {r.swapped}
            </p>
          )}
        </>
      )}
    </div>
  );
}
