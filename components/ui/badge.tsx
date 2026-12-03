import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold", {
  variants: {
    variant: {
      live: "bg-emerald-light text-emerald-dark",
      example: "bg-slate-200 text-slate-700",
      demo: "bg-gold-light text-gold-dark",
      stale: "bg-gold-light text-gold-dark",
    },
  },
  defaultVariants: { variant: "demo" },
});

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
