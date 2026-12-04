"use client";
// The signed-in staff member, for display only (name, role, which buttons to show).
// It is never trusted for access: the server checks again on every action.
import { createContext, useContext } from "react";
import type { Role } from "./roles";

export type StaffView = { name: string; email: string; role: Role };

const StaffContext = createContext<StaffView | null>(null);

export function StaffProvider({ staff, children }: { staff: StaffView; children: React.ReactNode }) {
  return <StaffContext value={staff}>{children}</StaffContext>;
}

export function useStaff(): StaffView | null {
  return useContext(StaffContext);
}
