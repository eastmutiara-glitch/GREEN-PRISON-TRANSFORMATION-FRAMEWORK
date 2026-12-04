import Image from "next/image";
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
  return (
    <span className={cn("inline-grid shrink-0 place-items-center rounded-lg bg-white p-1", className)}>
      <Image
        src="/brand/jabatan-penjara-malaysia.png"
        alt={decorative ? "" : "Jabatan Penjara Malaysia crest"}
        width={Math.round((size * 406) / 492)}
        height={size}
        priority={priority}
      />
    </span>
  );
}
