import Image from "next/image";
import { cn } from "@/lib/utils";

/** Jabatan Penjara Malaysia crest (file supplied by the project owner). Shown on a white tile. */
export function DepartmentLogo({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <span className={cn("inline-grid shrink-0 place-items-center rounded-lg bg-white p-1", className)}>
      <Image
        src="/brand/jabatan-penjara-malaysia.png"
        alt="Jabatan Penjara Malaysia crest"
        width={Math.round((size * 406) / 492)}
        height={size}
        priority
      />
    </span>
  );
}
