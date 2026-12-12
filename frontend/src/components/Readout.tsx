import { motion } from "framer-motion";
import type { TaskResult, TokenInfo, Task } from "@/lib/types";
import { CLASSES, TASK_LABEL } from "@/lib/types";
import { cap, cn, pct } from "@/lib/utils";

/** The exact token sequence the model received; unknown tokens (mapped to <UNK>) are struck through. */
export function TokenStrip({ tokens, limit = 60, className }: { tokens: TokenInfo; limit?: number; className?: string }) {
  const seq = tokens.sequence ?? [];
  const shown = seq.slice(0, limit);
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-1" aria-label="Tokens sent to the model">
        {shown.map(([t, known], i) => (
          <span key={i} title={known ? "In vocabulary" : "Not in vocabulary — encoded as <UNK>"}
            className={cn("rounded-[4px] px-1.5 py-0.5 font-mono text-[11.5px] leading-5",
              known ? "bg-surface-2 text-text-2" : "border border-dashed border-warn/60 text-warn line-through decoration-warn/50")}>
            {t}
          </span>
        ))}
        {seq.length > limit && <span className="px-1 py-0.5 text-[11.5px] text-text-3">+{seq.length - limit} more</span>}
      </div>
      <p className="mt-2 text-xs text-text-3">
        {tokens.tokens_used} of {tokens.max_len} positions used · {tokens.unknown_tokens} unknown
        {tokens.truncated && ` · input truncated (${tokens.total_tokens} tokens total)`}
      </p>
    </div>
  );
}

/** Horizontal probability breakdown; the predicted class is drawn in the signal colour. */
export function ProbabilityBars({ task, result, compact = false }: { task: Task; result: TaskResult; compact?: boolean }) {
  return (
    <ul className={cn("space-y-1.5", compact && "space-y-1")}>
      {CLASSES[task].map((c) => {
        const p = result.probabilities[c] ?? 0;
        const top = c === result.prediction;
        return (
          <li key={c} className="grid grid-cols-[104px_1fr_52px] items-center gap-2 text-[13px]">
            <span className={cn("truncate", top ? "font-medium text-text" : "text-text-2")}>{cap(c)}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p * 100)} aria-label={`${cap(c)} probability`}>
              <motion.span className={cn("block h-full rounded-full", top ? "bg-signal" : "bg-line-strong")}
                initial={{ width: 0 }} animate={{ width: `${Math.max(p * 100, 0.5)}%` }} transition={{ duration: 0.5, ease: "easeOut" }} />
            </span>
            <span className={cn("tabular text-right", top ? "font-medium text-text" : "text-text-3")}>{pct(p)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Headline result for one task: summary on the left, full probability breakdown on the right. */
export function ResultTile({ task, result }: { task: Task; result: TaskResult }) {
  return (
    <div className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-center">
      <div>
        <p className="text-[13px] text-text-2">{TASK_LABEL[task]}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight">{cap(result.prediction)}</p>
        <p className="tabular mt-0.5 text-xs text-text-3"><span className="font-medium text-signal">{pct(result.confidence)}</span> softmax</p>
      </div>
      <ProbabilityBars task={task} result={result} compact />
    </div>
  );
}
