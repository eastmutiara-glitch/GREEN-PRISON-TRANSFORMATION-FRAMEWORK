"use client";
// Records (ticket 16) and the latest insight (ticket 17) come from the shared database: the staff
// layout loads them on the server and every change goes through a server action that checks the
// role, saves, and returns the current state.
import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  addRecordAction,
  deleteRecordAction,
  listRecordsAction,
  resetDemoAction,
  updateRecordAction,
  type RecordsResult,
} from "@/app/(staff)/data-entry/actions";
import { latestInsightAction } from "@/app/(staff)/ai-advisor/actions";
import type { RecordInput } from "./validation";
import type { DailyRecord, SavedInsight } from "./types";

export type Notice = "load-failed" | null;
export type ChangeResult = Exclude<RecordsResult, { ok: true }> | { ok: true };

interface StoreValue {
  /** Always true: records arrive with the page. Kept so pages can show a loading state later. */
  ready: boolean;
  records: DailyRecord[];
  lastInsight: SavedInsight | null;
  notice: Notice;
  addRecord: (input: RecordInput) => Promise<ChangeResult>;
  /** `version` is the record's updatedAt when the editor opened it. */
  updateRecord: (id: string, version: string, input: RecordInput) => Promise<ChangeResult>;
  deleteRecord: (id: string) => Promise<ChangeResult>;
  resetToDemo: () => Promise<ChangeResult>;
  /** Shows an insight the server has just saved. */
  setInsight: (insight: SavedInsight) => void;
  dismissNotice: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

/** Server actions can also fail at the network level (offline, deploy in progress). */
async function call(action: () => Promise<RecordsResult>): Promise<RecordsResult> {
  try {
    return await action();
  } catch {
    return { ok: false, error: "server" };
  }
}

export function StoreProvider({
  initialRecords,
  initialInsight,
  children,
}: {
  /** null when the database could not be read. */
  initialRecords: DailyRecord[] | null;
  initialInsight: SavedInsight | null;
  children: React.ReactNode;
}) {
  const [records, setRecords] = useState<DailyRecord[]>(initialRecords ?? []);
  const [notice, setNotice] = useState<Notice>(initialRecords === null ? "load-failed" : null);
  const [lastInsight, setLastInsight] = useState<SavedInsight | null>(initialInsight);
  // Insight answers can also arrive out of order; keep the newest by its creation time.
  const showInsight = useCallback((insight: SavedInsight | null) => {
    setLastInsight((cur) => (insight && cur && Date.parse(cur.createdAt) > Date.parse(insight.createdAt) ? cur : insight ?? cur));
  }, []);

  // Answers can arrive out of order (a slow reload after a quick save). Only the answer to the
  // latest request may replace the list, and a background reload never runs during a change.
  const latest = useRef(0);
  const changing = useRef(0);
  const apply = useCallback(async (action: () => Promise<RecordsResult>, isChange = true): Promise<ChangeResult> => {
    const ticket = ++latest.current;
    if (isChange) changing.current++;
    const r = await call(action);
    if (isChange) changing.current--;
    if (r.records && ticket === latest.current) setRecords(r.records);
    return r.ok ? { ok: true } : r;
  }, []);

  // Other staff may change records: reload the shared list when this tab becomes visible again and
  // on each move between pages (the layout, and so its first list, stays mounted).
  const reload = useCallback(async () => {
    if (changing.current > 0) return;
    const [r, i] = await Promise.all([apply(listRecordsAction, false), latestInsightAction().catch(() => null)]);
    if (r.ok) setNotice((n) => (n === "load-failed" ? null : n));
    if (i?.ok) showInsight(i.insight);
  }, [apply, showInsight]);
  const pathname = usePathname();
  const firstPath = useRef(pathname);
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = pathname;
    void reload();
  }, [pathname, reload]);
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  const value = useMemo<StoreValue>(
    () => ({
      ready: true,
      records,
      lastInsight,
      notice,
      addRecord: (input) => apply(() => addRecordAction(input)),
      updateRecord: (id, version, input) => apply(() => updateRecordAction(id, version, input)),
      deleteRecord: (id) => apply(() => deleteRecordAction(id)),
      resetToDemo: () => apply(resetDemoAction),
      setInsight: (insight) => showInsight(insight),
      dismissNotice: () => setNotice(null),
    }),
    [records, lastInsight, notice, apply, showInsight],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}
