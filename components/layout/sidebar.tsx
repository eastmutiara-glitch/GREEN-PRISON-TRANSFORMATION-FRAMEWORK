"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, ClipboardList, LayoutDashboard, Menu, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/data-entry", label: "Data Entry", icon: ClipboardList },
  { href: "/ai-advisor", label: "AI Advisor", icon: Sparkles },
  { href: "/simulator", label: "Impact Simulator", icon: BarChart3 },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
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
    <div className="px-5 pb-4">
      <p className="font-display text-xl font-bold text-white">GREENPRISON AI</p>
      <p className="text-[13px] text-slate-300">Penjara Kajang · Pilot MVP</p>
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
        <p className="m-5 rounded-lg bg-white/10 p-3 text-[13px] text-slate-300">
          Data is stored in this browser only. Not approved for live prison operations.
        </p>
      </aside>
      <div className="flex items-center justify-between bg-navy px-4 py-3 text-white md:hidden">
        <p className="font-display text-lg font-bold">GREENPRISON AI</p>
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
        </div>
      )}
    </>
  );
}
