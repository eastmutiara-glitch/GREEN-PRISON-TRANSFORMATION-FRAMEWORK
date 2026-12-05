"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, ClipboardList, FolderOpen, LayoutDashboard, LogOut, Menu, Sparkles, Users, X } from "lucide-react";
import { signOutAction } from "@/app/sign-in/actions";
import { DepartmentLogo } from "@/components/layout/department-logo";
import { FlagBand, FlagCorner } from "@/components/layout/flag-stripe";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { can, type Permission } from "@/lib/auth/roles";
import { useStaff } from "@/lib/auth/staff-context";
import { useI18n } from "@/lib/i18n/client";
import type { Messages } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

// Links are hidden for roles that cannot use the page. The page itself also checks on the server.
const NAV: { href: string; label: keyof Messages["nav"]; icon: typeof LayoutDashboard; needs: Permission }[] = [
  { href: "/", label: "dashboard", icon: LayoutDashboard, needs: "viewDashboard" },
  { href: "/data-entry", label: "dataEntry", icon: ClipboardList, needs: "editRecords" },
  { href: "/ai-advisor", label: "aiAdvisor", icon: Sparkles, needs: "generateInsights" },
  { href: "/simulator", label: "simulator", icon: BarChart3, needs: "useSimulator" },
  { href: "/admin/users", label: "staffAccounts", icon: Users, needs: "manageUsers" },
];

function StaffBlock() {
  const staff = useStaff();
  const { t } = useI18n();
  if (!staff) return null;
  return (
    <div className="mx-5 mt-4 border-t border-white/10 pt-4 text-[13px] text-slate-300">
      <p className="truncate font-semibold text-white" title={staff.email}>
        {staff.name}
      </p>
      <p>{t.roles[staff.role]}</p>
      <form action={signOutAction} className="mt-2">
        <button
          type="submit"
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-white underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-gold"
        >
          <LogOut aria-hidden className="size-[18px]" />
          {t.common.signOut}
        </button>
      </form>
    </div>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const staff = useStaff();
  const { t } = useI18n();
  return (
    <nav aria-label={t.nav.label}>
      {NAV.filter(({ needs }) => can(staff?.role, needs)).map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center gap-3 border-l-4 border-transparent px-5 font-medium text-slate-100 hover:bg-white/10 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-gold",
              active && "border-[#7ccf6a] bg-gradient-to-r from-emerald to-emerald-dark font-semibold text-white hover:bg-emerald",
            )}
          >
            <Icon aria-hidden className="size-5" />
            {t.nav[label]}
          </Link>
        );
      })}
    </nav>
  );
}

function Brand() {
  const { t } = useI18n();
  return (
    <div className="relative flex flex-col items-center gap-2 px-5 pt-6 pb-4 text-center">
      <DepartmentLogo size={72} decorative priority className="relative shadow-lg" />
      <p className="relative font-display text-2xl font-bold leading-tight text-white">{t.brand.appName}</p>
      <p className="relative text-[13px] leading-snug text-slate-200">
        {t.brand.department} · {t.brand.pilot}
      </p>
    </div>
  );
}

export function Sidebar() {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <>
      <aside className="sidebar-bg relative hidden w-64 shrink-0 overflow-hidden pb-5 md:flex md:flex-col">
        <FlagCorner className="pointer-events-none absolute top-0 left-0 h-24 w-48" />
        <Brand />
        <div className="mb-3 flex justify-center">
          <LanguageSwitch />
        </div>
        <div className="mb-2 border-t border-white/10" />
        <NavLinks />
        <StaffBlock />
        <p className="m-5 mt-auto flex gap-2 rounded-lg border border-white/15 bg-white/10 p-3 text-[13px] text-slate-200">
          <FolderOpen aria-hidden className="mt-0.5 size-4 shrink-0" />
          {t.nav.browserOnly}
        </p>
      </aside>
      <div className="md:hidden">
        <FlagBand />
      </div>
      <div className="grid grid-cols-[2.75rem_1fr_2.75rem] items-center gap-2 bg-navy px-4 py-3 text-white md:hidden">
        <DepartmentLogo size={32} className="p-0.5" />
        <p className="text-center font-display text-lg font-bold leading-tight">{t.brand.appName}</p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="grid size-11 place-items-center rounded-lg focus-visible:outline-3 focus-visible:outline-gold"
        >
          {open ? <X aria-hidden /> : <Menu aria-hidden />}
          <span className="sr-only">{open ? t.nav.closeMenu : t.nav.openMenu}</span>
        </button>
      </div>
      <div className="flex justify-center bg-navy pb-3 md:hidden">
        <LanguageSwitch />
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
