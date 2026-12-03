"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { browserStore, demoState, loadState, saveState, type LoadNotice } from "./storage";
import type { RecordInput } from "./validation";
import type { DailyRecord, SavedInsight, StoredState } from "./types";

interface StoreValue {
  /** false until the browser copy has been read (avoids hydration mismatch). */
  ready: boolean;
  records: DailyRecord[];
  lastInsight: SavedInsight | null;
  notice: LoadNotice;
  saveFailed: boolean;
  addRecord: (input: RecordInput) => void;
  updateRecord: (id: string, input: RecordInput) => void;
  deleteRecord: (id: string) => void;
  resetToDemo: () => void;
  setInsight: (insight: SavedInsight) => void;
  dismissNotice: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `r-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<StoredState>(demoState);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState<LoadNotice>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    const loaded = loadState(browserStore());
    // Reading browser storage must happen after mount, so the server and
    // first client render match. This one-off sync is intentional.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(loaded.state);
    setNotice(loaded.notice);
    setReady(true);
  }, []);

  const dirty = useRef(false);
  const commit = useCallback((next: (s: StoredState) => StoredState) => {
    dirty.current = true;
    setState(next);
  }, []);

  // Save after each change (not inside the state updater, which must stay pure).
  useEffect(() => {
    if (!dirty.current) return;
    dirty.current = false;
    const ok = saveState(browserStore(), state);
    setSaveFailed(!ok);
  }, [state]);

  const value = useMemo<StoreValue>(
    () => ({
      ready,
      records: state.records,
      lastInsight: state.lastInsight,
      notice,
      saveFailed,
      addRecord: (input) =>
        commit((s) => ({
          ...s,
          records: [...s.records, { ...input, id: newId(), isDemo: false, updatedAt: new Date().toISOString() }],
        })),
      updateRecord: (id, input) =>
        commit((s) => ({
          ...s,
          records: s.records.map((r) =>
            r.id === id ? { ...input, id, isDemo: false, updatedAt: new Date().toISOString() } : r,
          ),
        })),
      deleteRecord: (id) => commit((s) => ({ ...s, records: s.records.filter((r) => r.id !== id) })),
      resetToDemo: () => commit(() => demoState()),
      setInsight: (insight) => commit((s) => ({ ...s, lastInsight: insight })),
      dismissNotice: () => setNotice(null),
    }),
    [ready, state, notice, saveFailed, commit],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(StoreContext);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
}
