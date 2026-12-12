import * as React from "react";
import { cn } from "@/lib/utils";

const base = "w-full rounded-md border border-line-strong bg-surface px-3 text-sm text-text placeholder:text-text-3 transition-colors focus-visible:outline-none focus-visible:border-indigo focus-visible:ring-2 focus-visible:ring-indigo/25 disabled:opacity-60 aria-[invalid=true]:border-bad";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(base, "h-9", className)} {...p} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(base, "min-h-32 py-2.5 leading-relaxed resize-y", className)} {...p} />
));
Textarea.displayName = "Textarea";

export function Label({ className, ...p }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-[13px] font-medium text-text", className)} {...p} />;
}
