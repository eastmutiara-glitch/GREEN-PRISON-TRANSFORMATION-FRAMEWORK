"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { fmtDate, fmtNum, todayLocal } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { DailyRecord } from "@/lib/types";
import { validateRecord, type FieldErrors, type RecordInput } from "@/lib/validation";

type FieldKey = Exclude<keyof RecordInput, "date">;
type FormValues = Record<keyof RecordInput, string>;

const REQUIRED: FieldKey[] = ["vegetablePrepKg", "fishPrepKg", "riceKg", "leftoverVegKg", "compostedKg", "otherFoodRecoveryKg"];

const EMPTY: FormValues = {
  date: "", vegetablePrepKg: "", fishPrepKg: "", riceKg: "", leftoverVegKg: "",
  compostedKg: "", otherFoodRecoveryKg: "", recyclablesKg: "",
  avoidedExpenditureRm: "", interventionCostRm: "", newlyTrainedInmates: "",
};

export function toFormValues(r: DailyRecord): FormValues {
  const s = (v: number | null) => (v === null ? "" : String(v));
  return {
    date: r.date, vegetablePrepKg: s(r.vegetablePrepKg), fishPrepKg: s(r.fishPrepKg), riceKg: s(r.riceKg),
    leftoverVegKg: s(r.leftoverVegKg), compostedKg: s(r.compostedKg), otherFoodRecoveryKg: s(r.otherFoodRecoveryKg),
    recyclablesKg: s(r.recyclablesKg), avoidedExpenditureRm: s(r.avoidedExpenditureRm),
    interventionCostRm: s(r.interventionCostRm), newlyTrainedInmates: s(r.newlyTrainedInmates),
  };
}

/** Confirmation shown in the form's status region after a successful save. */
export function savedMessage(date: string, edited: boolean): string {
  return edited
    ? `Changes to the record for ${fmtDate(date)} saved. Dashboard figures are updated.`
    : `Record for ${fmtDate(date)} saved. Dashboard figures are updated.`;
}

/** Blank required fields become NaN (rejected); blank optional fields become null. */
function toInput(v: FormValues): Record<string, unknown> {
  const out: Record<string, unknown> = { date: v.date };
  for (const k of Object.keys(EMPTY) as (keyof RecordInput)[]) {
    if (k === "date") continue;
    const raw = v[k].trim();
    out[k] = raw === "" ? (REQUIRED.includes(k) ? Number.NaN : null) : Number(raw);
  }
  return out;
}

function Field({
  id, label, value, error, hint, onChange, inputMode = "decimal", type = "text",
}: {
  id: keyof RecordInput; label: string; value: string; error?: string; hint?: string;
  onChange: (v: string) => void; inputMode?: "decimal" | "numeric"; type?: "text" | "date";
}) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        inputMode={type === "date" ? undefined : inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-[13px] text-danger">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1 text-[13px] text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function RecordForm({
  editing, onDone, initialSaved = null,
}: {
  editing: DailyRecord | null;
  /** Called when editing ends; carries the confirmation message after a successful save. */
  onDone: (savedMessage?: string) => void;
  /** A confirmation to show on mount, e.g. after the edit form is swapped back for the add form. */
  initialSaved?: string | null;
}) {
  const { records, addRecord, updateRecord } = useStore();
  const [values, setValues] = useState<FormValues>(() => (editing ? toFormValues(editing) : { ...EMPTY, date: todayLocal() }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState<string | null>(initialSaved);
  const savedRef = useRef<HTMLParagraphElement>(null);

  // After an edit is saved the form remounts and the focused "Save changes" button is gone.
  // Move focus to the confirmation so keyboard and screen-reader users keep their place and hear it.
  useEffect(() => {
    if (initialSaved) savedRef.current?.focus();
  }, [initialSaved]);

  const set = (k: keyof RecordInput) => (v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    setSaved(null);
  };
  const parts = (["vegetablePrepKg", "fishPrepKg", "riceKg", "leftoverVegKg"] as const).map((k) => values[k].trim());
  const nums = parts.map(Number);
  const total =
    parts.every((p) => p !== "") && nums.every((n) => Number.isFinite(n) && n >= 0) ? nums.reduce((a, b) => a + b, 0) : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const result = validateRecord(toInput(values), records, { editingId: editing?.id, today: todayLocal() });
    if (!result.ok) {
      setErrors(result.errors);
      const first = Object.keys(result.errors)[0];
      if (first) document.getElementById(first)?.focus();
      return;
    }
    if (editing) updateRecord(editing.id, result.value);
    else addRecord(result.value);
    setErrors({});
    // Editing remounts the form as the add form, so the parent carries the message across.
    if (editing) onDone(savedMessage(result.value.date, true));
    else {
      setSaved(savedMessage(result.value.date, false));
      setValues({ ...EMPTY, date: "" });
    }
  }

  const errorCount = Object.keys(errors).length;

  return (
    <Card>
      <CardTitle>{editing ? `Edit record for ${fmtDate(editing.date)}` : "Add a daily record"}</CardTitle>
      <CardDescription>One record per date. Quantities in kg, money in RM. Fields marked optional can be left blank.</CardDescription>
      {errorCount > 0 && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
          Please fix {errorCount} field{errorCount === 1 ? "" : "s"} below. Nothing was saved.
        </p>
      )}
      {saved && (
        <p ref={savedRef} tabIndex={-1} role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-light px-3 py-2 text-sm text-emerald-dark">
          {saved}
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-3">
        <div className="max-w-60">
          <Field id="date" type="date" label="Date" value={values.date} error={errors.date} onChange={set("date")} />
        </div>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 font-semibold text-navy">Food waste generated (kg)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="vegetablePrepKg" label="Vegetable preparation" value={values.vegetablePrepKg} error={errors.vegetablePrepKg} onChange={set("vegetablePrepKg")} />
            <Field id="fishPrepKg" label="Fish preparation" value={values.fishPrepKg} error={errors.fishPrepKg} onChange={set("fishPrepKg")} />
            <Field id="riceKg" label="Rice" value={values.riceKg} error={errors.riceKg} onChange={set("riceKg")} />
            <Field id="leftoverVegKg" label="Leftover vegetables" value={values.leftoverVegKg} error={errors.leftoverVegKg} onChange={set("leftoverVegKg")} />
          </div>
          <p className="mt-3 flex justify-between rounded-lg bg-canvas px-3 py-2 font-semibold">
            <span>Total food waste (calculated)</span>
            <span className="whitespace-nowrap">{total === null ? "—" : `${fmtNum(total, 1)} kg`}</span>
          </p>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 font-semibold text-navy">Recovery (kg)</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="compostedKg" label="Food waste composted" value={values.compostedKg} error={errors.compostedKg} onChange={set("compostedKg")} />
            <Field id="otherFoodRecoveryKg" label="Other verified food recovery" value={values.otherFoodRecoveryKg} error={errors.otherFoodRecoveryKg} onChange={set("otherFoodRecoveryKg")} />
            <div className="sm:col-span-2">
              <Field id="recyclablesKg" label="Non-food recyclables (optional)" value={values.recyclablesKg} error={errors.recyclablesKg} hint="Reported separately. Not counted in food recovery." onChange={set("recyclablesKg")} />
            </div>
          </div>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 font-semibold text-navy">Finance (RM) and training</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="avoidedExpenditureRm" label="Documented avoided expenditure (optional)" value={values.avoidedExpenditureRm} error={errors.avoidedExpenditureRm} hint="Leave blank if not documented." onChange={set("avoidedExpenditureRm")} />
            <Field id="interventionCostRm" label="Incremental intervention cost (optional)" value={values.interventionCostRm} error={errors.interventionCostRm} onChange={set("interventionCostRm")} />
            <Field id="newlyTrainedInmates" label="Newly trained inmates (optional)" inputMode="numeric" value={values.newlyTrainedInmates} error={errors.newlyTrainedInmates} hint="Aggregate count only. No names or IDs." onChange={set("newlyTrainedInmates")} />
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <Button type="submit">{editing ? "Save changes" : "Save record"}</Button>
          {editing ? (
            <Button type="button" variant="outline" onClick={() => onDone()}>Cancel editing</Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => { setValues({ ...EMPTY, date: "" }); setErrors({}); setSaved(null); }}>
              Clear form
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
