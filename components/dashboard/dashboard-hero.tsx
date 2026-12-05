"use client";

import Image from "next/image";
import { useI18n } from "@/lib/i18n/client";
import type { DailyRecord } from "@/lib/types";

/**
 * Photo for the right side of the hero: Ibu Pejabat Penjara Malaysia, supplied by the project
 * owner, who confirmed it may be used. Set to null to fall back to the neutral drawing below.
 */
const HERO_PHOTO: string | null = "/brand/ibu-pejabat-penjara-malaysia.webp";

/** Neutral drawing of a generic public building with trees. Not any real building. */
function BuildingArt() {
  return (
    <svg viewBox="0 0 520 220" aria-hidden focusable={false} preserveAspectRatio="xMaxYMax slice" className="h-full w-full">
      <defs>
        <linearGradient id="hero-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d9e8f6" />
          <stop offset="1" stopColor="#eef4fa" />
        </linearGradient>
      </defs>
      <rect width="520" height="220" fill="url(#hero-sky)" />
      <circle cx="455" cy="48" r="22" fill="#fff6d6" />
      {/* Shifted left so the date range box, top right, does not cover the tower. */}
      <g transform="translate(-80 0)">
        {/* main block */}
        <rect x="150" y="86" width="290" height="120" fill="#c9714f" />
        <rect x="150" y="80" width="290" height="10" fill="#e9e2d6" />
        {/* central tower and dome */}
        <rect x="260" y="50" width="70" height="156" fill="#d27c58" />
        <path d="M262 52a33 30 0 0 1 66 0z" fill="#3f8f7a" />
        <rect x="292" y="10" width="6" height="16" fill="#3f8f7a" />
        <circle cx="295" cy="26" r="7" fill="#3f8f7a" />
        {/* windows */}
        {[0, 1, 2].map((row) =>
          [168, 196, 224, 350, 378, 406].map((x) => (
            <rect key={`${row}-${x}`} x={x} y={100 + row * 34} width="14" height="22" rx="7" fill="#f4ede2" />
          )),
        )}
        {[0, 1, 2].map((row) => (
          <rect key={`t${row}`} x="283" y={72 + row * 40} width="24" height="28" rx="12" fill="#f4ede2" />
        ))}
        {/* sign wall, blank on purpose */}
        <rect x="360" y="172" width="140" height="40" rx="3" fill="#3b4652" />
      </g>
      {/* trees and lawn */}
      <rect y="200" width="520" height="20" fill="#7fb069" />
      <circle cx="40" cy="170" r="34" fill="#4f9a52" />
      <circle cx="70" cy="186" r="24" fill="#3f8a46" />
      <circle cx="505" cy="160" r="30" fill="#4f9a52" />
      <rect x="37" y="190" width="6" height="14" fill="#5d4330" />
    </svg>
  );
}

export function DashboardHero({
  title,
  description,
  showing,
  records,
  children,
}: {
  title: string;
  description: string;
  showing: string;
  records: DailyRecord[];
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const demoCount = records.filter((r) => r.isDemo).length;
  return (
    <section className="hero-bg relative mb-4 overflow-hidden rounded-2xl border border-line shadow-sm lg:min-h-[228px]">
      {/* The picture sits behind the right side only from large screens up, faded towards the text. */}
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[48%] lg:block [mask-image:linear-gradient(to_right,transparent,black_25%)]">
        {HERO_PHOTO ? <Image src={HERO_PHOTO} alt="" fill priority sizes="(min-width: 1024px) 40vw, 1px" className="object-cover object-[center_30%]" /> : <BuildingArt />}
      </div>
      <div className="relative flex flex-wrap items-start justify-between gap-x-5 gap-y-3 p-4 md:p-6">
        <div className="max-w-2xl lg:max-w-[54%]">
          <h1 className="font-display text-3xl font-bold leading-tight text-emerald-dark md:text-[40px]">{title}</h1>
          <p className="text-ink md:text-lg">{description}</p>
          <p className="mt-1 text-sm text-muted">{showing}</p>
          {demoCount > 0 && (
            <p className="mt-3 text-sm text-ink">
              <span className="mr-1 rounded-full bg-gold-light px-2.5 py-1 font-semibold text-gold-dark ring-1 ring-amber-200">
                {t.demo.dataTag}
              </span>{" "}
              {demoCount === records.length ? t.demo.allDemo : t.demo.someDemo(demoCount, records.length)}
            </p>
          )}
        </div>
        {children && <div className="rounded-xl bg-white/90 p-2 shadow-sm backdrop-blur">{children}</div>}
      </div>
    </section>
  );
}
