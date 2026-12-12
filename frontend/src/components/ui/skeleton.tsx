import { cn } from "@/lib/utils";
/** Rendered as a block-level span so it is valid inside <p>, <dd> and headings. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-md", className)} />;
}
