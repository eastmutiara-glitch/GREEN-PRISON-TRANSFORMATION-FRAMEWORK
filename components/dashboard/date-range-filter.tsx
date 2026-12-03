"use client";

import { Input, Label, Select } from "@/components/ui/input";
import type { RangePreset } from "@/lib/date-range";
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
  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-56">
        <Label htmlFor="range">Date range</Label>
        <Select id="range" value={preset} onChange={(e) => onPreset(e.target.value as RangePreset)}>
          <option value="7">Last 7 recorded days</option>
          <option value="14">Last 14 recorded days</option>
          <option value="28">Last 28 recorded days</option>
          <option value="all">All records</option>
          <option value="custom">Custom range</option>
        </Select>
      </div>
      {preset === "custom" && (
        <>
          <div>
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={custom.from ?? ""} onChange={(e) => onCustom({ ...custom, from: e.target.value || null })} />
          </div>
          <div>
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={custom.to ?? ""} onChange={(e) => onCustom({ ...custom, to: e.target.value || null })} />
          </div>
          {custom.from && custom.to && custom.from > custom.to && (
            <p role="alert" className="basis-full text-[13px] text-danger">
              The From date is after the To date. Swap them to see records.
            </p>
          )}
        </>
      )}
    </div>
  );
}
