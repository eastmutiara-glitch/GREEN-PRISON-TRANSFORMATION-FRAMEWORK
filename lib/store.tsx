"use client";
// Records come from the shared database (ticket 16): the staff layout loads them on the server and
// every change goes through a server action that checks the role, saves, and returns the current
// list. The latest insight still lives in this browser until ticket 17.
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
import { browserStore, loadInsight, saveInsight, type LoadNotice } from "./storage";
import type { RecordInput } from "./validation";
import type { DailyRecord, SavedInsight } from "./types";

export type Notice = LoadNotice | "load-failed";
export type ChangeResult = Exclude<RecordsResult, { ok: true }> | { ok: true };

interface StoreValue {
  /** Always true: records arrive with the page. Kept so pages can show a loading state later. */
  ready: boolean;
  records: DailyRecord[];
  lastInsight: SavedInsight | null;
  notice: Notice;
  saveFailed: boolean;
  addRecord: (input: RecordInput) => Promise<ChangeResult>;
  /** `version` is the record's updatedAt when the editor opened it. */
  updateRecord: (id: string, version: string, input: RecordInput) => Promise<ChangeResult>;
  deleteRecord: (id: string) => Promise<ChangeResult>;
  resetToDemo: () => Promise<ChangeResult>;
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
  children,
}: {
  /** null when the database could not be read. */
  initialRecords: DailyRecord[] | null;
  children: React.ReactNode;
}) {
  const [records, setRecords] = useState<DailyRecord[]>(initialRecords ?? []);
  const [notice, setNotice] = useState<Notice>(initialRecords === null ? "load-failed" : null);
  const [lastInsight, setLastInsight] = useState<SavedInsight | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    const loaded = loadInsight(browserStore());
    // Reading browser storage must happen after mount, so the server and first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLastInsight(loaded.insight);
    if (loaded.notice) setNotice((n) => n ?? loaded.notice);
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
    const r = await apply(listRecordsAction, false);
    if (r.ok) setNotice((n) => (n === "load-failed" ? null : n));
  }, [apply]);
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
      saveFailed,
      addRecord: (input) => apply(() => addRecordAction(input)),
      updateRecord: (id, version, input) => apply(() => updateRecordAction(id, version, input)),
      deleteRecord: (id) => apply(() => deleteRecordAction(id)),
      resetToDemo: async () => {
        const r = await apply(resetDemoAction);
        if (r.ok) {
          setLastInsight(null);
          setSaveFailed(!saveInsight(browserStore(), null));
        }
        return r;
      },
      setInsight: (insight) => {
        setLastInsight(insight);
        setSaveFailed(!saveInsight(browserStore(), insight));
      },
      dismissNotice: () => setNotice(null),
    }),
    [records, lastInsight, notice, saveFailed, apply],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}
