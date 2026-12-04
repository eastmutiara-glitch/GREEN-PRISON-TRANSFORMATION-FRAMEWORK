"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, ClipboardList, LayoutDashboard, Menu, Sparkles, Users, X } from "lucide-react";
import { signOutAction } from "@/app/sign-in/actions";
import { DepartmentLogo } from "@/components/layout/department-logo";
import { can, ROLE_LABEL, type Permission } from "@/lib/auth/roles";
import { useStaff } from "@/lib/auth/staff-context";
import { cn } from "@/lib/utils";

// Links are hidden for roles that cannot use the page. The page itself also checks on the server.
const NAV: { href: string; label: string; icon: typeof LayoutDashboard; needs: Permission }[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, needs: "viewDashboard" },
  { href: "/data-entry", label: "Data Entry", icon: ClipboardList, needs: "editRecords" },
  { href: "/ai-advisor", label: "AI Advisor", icon: Sparkles, needs: "generateInsights" },
  { href: "/simulator", label: "Impact Simulator", icon: BarChart3, needs: "useSimulator" },
  { href: "/admin/users", label: "Staff accounts", icon: Users, needs: "manageUsers" },
];

function StaffBlock() {
  const staff = useStaff();
  if (!staff) return null;
  return (
    <div className="mx-5 mt-4 border-t border-white/10 pt-4 text-[13px] text-slate-300">
      <p className="truncate font-semibold text-white" title={staff.email}>
        {staff.name}
      </p>
      <p>{ROLE_LABEL[staff.role]}</p>
      <form action={signOutAction} className="mt-2">
        <button
          type="submit"
          className="min-h-11 font-semibold text-white underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
        >
          Sign out
        </button>
      </form>
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const staff = useStaff();
  return (
    <nav aria-label="Main">
      {NAV.filter(({ needs }) => can(staff?.role, needs)).map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 px-5 font-medium text-slate-200 hover:bg-white/10 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-gold",
              active && "bg-emerald text-white hover:bg-emerald",
            )}
          >
            <Icon aria-hidden className="size-[18px]" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-5 pb-4">
      <DepartmentLogo size={52} decorative priority />
      <div>
        <p className="font-display text-xl font-bold leading-tight text-white">GREENPRISON AI</p>
        <p className="text-[13px] leading-snug text-slate-300">Jabatan Penjara Malaysia · Pilot MVP</p>
      </div>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="hidden w-60 shrink-0 bg-navy py-5 md:block">
        <Brand />
        <div className="mb-2 border-t border-white/10" />
        <NavLinks />
        <StaffBlock />
        <p className="m-5 rounded-lg bg-white/10 p-3 text-[13px] text-slate-300">
          Data is stored in this browser only. Not approved for live prison operations.
        </p>
      </aside>
      <div className="flex items-center justify-between bg-navy px-4 py-3 text-white md:hidden">
        <p className="flex items-center gap-2 font-display text-lg font-bold">
          <DepartmentLogo size={32} className="p-0.5" />
          GREENPRISON AI
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="grid size-11 place-items-center rounded-lg focus-visible:outline-3 focus-visible:outline-gold"
        >
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
          <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        </button>
      </div>
      {open && (
        <div id="mobile-nav" className="bg-navy pb-3 md:hidden">
          <NavLinks onNavigate={() => setOpen(false)} />
          <StaffBlock />
        </div>
      )}
    </>
  );
}
