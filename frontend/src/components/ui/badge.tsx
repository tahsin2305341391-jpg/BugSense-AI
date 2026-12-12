import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium [&_svg]:size-3", {
  variants: {
    variant: {
      neutral: "bg-surface-2 text-text-2",
      outline: "border border-line-strong text-text-2",
      indigo: "bg-indigo-soft text-indigo",
      signal: "bg-signal-soft text-signal",
      good: "bg-good/12 text-good",
      warn: "bg-warn/12 text-warn",
      bad: "bg-bad/12 text-bad",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export function Badge({ className, variant, ...p }: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...p} />;
}
