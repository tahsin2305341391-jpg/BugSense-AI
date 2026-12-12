import type { ReactNode } from "react";
import { AlertTriangle, RotateCw } from "lucide-react";
import type { ApiError } from "@/lib/api";
import { Button } from "./ui/button";
import { cn } from "@/lib/utils";

export function EmptyState({ icon, title, description, action, className }: {
  icon: ReactNode; title: string; description: string; action?: ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <div className="mb-4 grid size-11 place-items-center rounded-lg border border-line bg-surface-2 text-text-3 [&_svg]:size-5">{icon}</div>
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-text-3">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }: { error: ApiError | Error; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-wrap items-start gap-3 rounded-lg border border-bad/30 sm:flex-nowrap bg-bad/5 p-4", className)}>
      <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-bad" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">Couldn't load this data</p>
        <p className="mt-0.5 break-words text-[13px] text-text-2">{error.message}</p>
      </div>
      {onRetry && <Button size="sm" variant="outline" className="w-full sm:w-auto sm:shrink-0" onClick={onRetry}><RotateCw /> Retry</Button>}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-[28px]">{title}</h1>
        {description && <p className="mt-2 text-[15px] leading-relaxed text-text-2">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Small marker telling the reader where a number comes from. */
export function SourceTag({ kind }: { kind: "training" | "live" }) {
  return kind === "live" ? (
    <span className="inline-flex items-center gap-1.5 text-xs text-text-3"><span className="size-1.5 rounded-full bg-good" />Live database</span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs text-text-3"><span className="size-1.5 rounded-full bg-indigo" />Training artifacts</span>
  );
}

export function Stat({ label, value, hint, source }: { label: string; value: ReactNode; hint?: ReactNode; source?: "training" | "live" }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[13px] text-text-2">{label}</p>
        {source && <SourceTag kind={source} />}
      </div>
      <p className="tabular mt-2 text-[26px] font-semibold leading-none tracking-[-0.02em]">{value}</p>
      {hint && <p className="mt-2 text-xs text-text-3">{hint}</p>}
    </div>
  );
}
