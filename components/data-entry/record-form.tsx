"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { fmtDate, fmtNum, todayLocal } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { Lang } from "@/lib/i18n/config";
import { messages, translateKnown } from "@/lib/i18n/messages";
import { can } from "@/lib/auth/roles";
import { useStaff } from "@/lib/auth/staff-context";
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
export function savedMessage(date: string, edited: boolean, lang: Lang = "en"): string {
  const d = messages(lang).dataEntry;
  const day = fmtDate(date, true, lang);
  return edited ? d.savedEdited(day) : d.saved(day);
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
  editing, onDone, initialSaved = null, initialProblem = null,
}: {
  editing: DailyRecord | null;
  /** Called when editing ends; carries the confirmation message after a successful save. */
  onDone: (savedMessage?: string, problemMessage?: string) => void;
  /** A confirmation to show on mount, e.g. after the edit form is swapped back for the add form. */
  initialSaved?: string | null;
  /** A problem to show on mount, e.g. after an edit was refused because someone else changed the record. */
  initialProblem?: string | null;
}) {
  const { records, addRecord, updateRecord } = useStore();
  const [values, setValues] = useState<FormValues>(() => (editing ? toFormValues(editing) : { ...EMPTY, date: todayLocal() }));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState<string | null>(initialSaved);
  /** A problem saving that is not about one field (server error, someone else's change). */
  const [problem, setProblem] = useState<string | null>(initialProblem);
  const problemRef = useRef<HTMLParagraphElement>(null);
  const [pending, setPending] = useState(false);
  const canEdit = can(useStaff()?.role, "editRecords");
  const savedRef = useRef<HTMLParagraphElement>(null);

  // After an edit is saved the form remounts and the focused "Save changes" button is gone.
  // Move focus to the confirmation so keyboard and screen-reader users keep their place and hear it.
  useEffect(() => {
    if (initialSaved) savedRef.current?.focus();
    else if (initialProblem) problemRef.current?.focus();
  }, [initialSaved, initialProblem]);
  const { t, lang } = useI18n();
  const f = t.dataEntry;
  const err = (k: keyof RecordInput) => (errors[k] ? translateKnown(errors[k], lang) : undefined);

  const set = (k: keyof RecordInput) => (v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    setSaved(null);
    setProblem(null);
  };
  const parts = (["vegetablePrepKg", "fishPrepKg", "riceKg", "leftoverVegKg"] as const).map((k) => values[k].trim());
  const nums = parts.map(Number);
  const total =
    parts.every((p) => p !== "") && nums.every((n) => Number.isFinite(n) && n >= 0) ? nums.reduce((a, b) => a + b, 0) : null;

  function showFieldErrors(fieldErrors: FieldErrors) {
    setErrors(fieldErrors);
    const first = Object.keys(fieldErrors)[0];
    if (first) document.getElementById(first)?.focus();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setProblem(null);
    const result = validateRecord(toInput(values), records, { editingId: editing?.id, today: todayLocal() });
    if (!result.ok) {
      showFieldErrors(result.errors);
      return;
    }
    setPending(true);
    const r = editing ? await updateRecord(editing.id, editing.updatedAt, result.value) : await addRecord(result.value);
    setPending(false);
    if (!r.ok) {
      if (r.fieldErrors && Object.keys(r.fieldErrors).length > 0) {
        showFieldErrors(r.fieldErrors);
        return;
      }
      setErrors({});
      if (r.error === "conflict" || r.error === "not-found") {
        // The list now holds the latest version; leave edit mode so the officer starts from it.
        onDone(undefined, r.error === "conflict" ? f.conflict : f.notFound);
        return;
      }
      setProblem(
        r.error === "signed-out"
          ? t.admin.sessionEnded
          : r.error === "forbidden"
            ? f.noPermission
            : r.error === "invalid" || r.error === "future-date"
              ? f.refused
              : f.saveFailed,
      );
      return;
    }
    setErrors({});
    // Editing remounts the form as the add form, so the parent carries the message across.
    if (editing) onDone(savedMessage(result.value.date, true, lang));
    else {
      setSaved(savedMessage(result.value.date, false, lang));
      setValues({ ...EMPTY, date: "" });
    }
  }

  const errorCount = Object.keys(errors).length;

  return (
    <Card>
      <CardTitle>{editing ? f.editTitle(fmtDate(editing.date, true, lang)) : f.addTitle}</CardTitle>
      <CardDescription>{f.formDescription}</CardDescription>
      {errorCount > 0 && (
        <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
          {f.fixFields(errorCount)}
        </p>
      )}
      {problem && (
        <p ref={problemRef} tabIndex={-1} role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
          {problem}
        </p>
      )}
      {!canEdit && <p className="mb-3 rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-muted">{t.records.readOnly}</p>}
      {saved && (
        <p ref={savedRef} tabIndex={-1} role="status" className="mb-3 rounded-lg border border-emerald-200 bg-emerald-light px-3 py-2 text-sm text-emerald-dark">
          {saved}
        </p>
      )}
      <form onSubmit={submit} noValidate className="space-y-3">
        <div className="max-w-60">
          <Field id="date" type="date" label={f.date} value={values.date} error={err("date")} onChange={set("date")} />
        </div>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 font-semibold text-navy">{f.generatedLegend}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="vegetablePrepKg" label={t.categories.vegetablePrepKg} value={values.vegetablePrepKg} error={err("vegetablePrepKg")} onChange={set("vegetablePrepKg")} />
            <Field id="fishPrepKg" label={t.categories.fishPrepKg} value={values.fishPrepKg} error={err("fishPrepKg")} onChange={set("fishPrepKg")} />
            <Field id="riceKg" label={t.categories.riceKg} value={values.riceKg} error={err("riceKg")} onChange={set("riceKg")} />
            <Field id="leftoverVegKg" label={t.categories.leftoverVegKg} value={values.leftoverVegKg} error={err("leftoverVegKg")} onChange={set("leftoverVegKg")} />
          </div>
          <p className="mt-3 flex justify-between rounded-lg bg-canvas px-3 py-2 font-semibold">
            <span>{f.totalCalculated}</span>
            <span className="whitespace-nowrap">{total === null ? "—" : `${fmtNum(total, 1)} kg`}</span>
          </p>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 font-semibold text-navy">{f.recoveryLegend}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="compostedKg" label={f.composted} value={values.compostedKg} error={err("compostedKg")} onChange={set("compostedKg")} />
            <Field id="otherFoodRecoveryKg" label={f.otherRecovery} value={values.otherFoodRecoveryKg} error={err("otherFoodRecoveryKg")} onChange={set("otherFoodRecoveryKg")} />
            <div className="sm:col-span-2">
              <Field id="recyclablesKg" label={f.recyclables} value={values.recyclablesKg} error={err("recyclablesKg")} hint={f.recyclablesHint} onChange={set("recyclablesKg")} />
            </div>
          </div>
        </fieldset>
        <fieldset className="rounded-lg border border-line p-3">
          <legend className="px-1 font-semibold text-navy">{f.financeLegend}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="avoidedExpenditureRm" label={f.avoided} value={values.avoidedExpenditureRm} error={err("avoidedExpenditureRm")} hint={f.avoidedHint} onChange={set("avoidedExpenditureRm")} />
            <Field id="interventionCostRm" label={f.intervention} value={values.interventionCostRm} error={err("interventionCostRm")} onChange={set("interventionCostRm")} />
            <Field id="newlyTrainedInmates" label={f.trained} inputMode="numeric" value={values.newlyTrainedInmates} error={err("newlyTrainedInmates")} hint={f.trainedHint} onChange={set("newlyTrainedInmates")} />
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending || !canEdit}>
            {pending ? f.saving : editing ? f.saveChanges : f.saveRecord}
          </Button>
          {editing ? (
            <Button type="button" variant="outline" onClick={() => onDone()}>{f.cancelEditing}</Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => { setValues({ ...EMPTY, date: "" }); setErrors({}); setSaved(null); }}>
              {f.clearForm}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
