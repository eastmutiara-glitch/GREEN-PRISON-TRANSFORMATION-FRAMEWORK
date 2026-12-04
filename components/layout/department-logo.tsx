"use client";

import Image from "next/image";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

/** Jabatan Penjara Malaysia crest (file supplied by the project owner). Shown on a white tile. */
/** Set `decorative` where the department name is already written next to the crest, so screen readers do not read it twice. */
export function DepartmentLogo({
  size = 48,
  className,
  decorative = false,
  priority = false,
}: {
  size?: number;
  className?: string;
  decorative?: boolean;
  priority?: boolean;
}) {
  const { t } = useI18n();
  return (
    <span className={cn("inline-grid shrink-0 place-items-center rounded-lg bg-white p-1", className)}>
      <Image
        src="/brand/jabatan-penjara-malaysia.png"
        alt={decorative ? "" : t.brand.crestAlt}
        width={Math.round((size * 406) / 492)}
        height={size}
        priority={priority}
      />
    </span>
  );
}
