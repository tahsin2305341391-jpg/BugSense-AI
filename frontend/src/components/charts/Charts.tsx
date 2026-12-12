import { Bar, BarChart, CartesianGrid, LabelList, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cap, cn, num, pct } from "@/lib/utils";

const legendText = (value: string) => <span style={{ color: "var(--text-2)" }}>{value}</span>;

type TooltipPayload = { name?: string; value?: number; color?: string; payload?: Record<string, unknown> };

function ChartTooltip({ active, payload, label, format }: { active?: boolean; payload?: TooltipPayload[]; label?: string | number; format: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-lg shadow-black/10">
      <p className="mb-1 font-medium text-text">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-text-2">
          <span className="size-2 rounded-sm" style={{ background: p.color }} />
          {p.name}: <span className="tabular font-medium text-text">{format(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

/** Single-series distribution. Magnitude only, so one hue. */
export function DistributionBars({ data, order, height = 220, color = "var(--signal)", name = "Issues", ariaLabel }: {
  data: Record<string, number>; order: string[]; height?: number; color?: string; name?: string; ariaLabel: string;
}) {
  const total = order.reduce((s, k) => s + (data[k] ?? 0), 0) || 1;
  const rows = order.map((k) => ({ label: cap(k), value: data[k] ?? 0, share: (data[k] ?? 0) / total }));
  return (
    <div role="img" aria-label={`${ariaLabel}: ${rows.map((r) => `${r.label} ${num(r.value)} (${pct(r.share)})`).join(", ")}`}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 76, bottom: 4, left: 4 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} strokeDasharray="0" />
          <XAxis type="number" hide domain={[0, "dataMax"]} />
          <YAxis type="category" dataKey="label" width={104} tickLine={false} axisLine={false} />
          <Tooltip cursor={{ fill: "var(--surface-2)" }} content={<ChartTooltip format={(v) => `${num(v)} (${pct(v / total)})`} />} />
          <Bar dataKey="value" name={name} fill={color} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false}>
            <LabelList dataKey="share" position="right" formatter={(v: unknown) => pct(Number(v))} className="fill-text-2 text-xs tabular" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** ANN vs TextCNN grouped bars (two validated series colours). */
export function CompareBars({ rows, height = 280 }: { rows: { metric: string; ANN: number; TextCNN: number }[]; height?: number }) {
  return (
    <div role="img" aria-label={`Model comparison: ${rows.map((r) => `${r.metric} ANN ${pct(r.ANN)}, TextCNN ${pct(r.TextCNN)}`).join("; ")}`}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={rows} margin={{ top: 20, right: 8, bottom: 4, left: -8 }} barGap={3} barCategoryGap="22%">
          <CartesianGrid vertical={false} />
          <XAxis dataKey="metric" tickLine={false} axisLine={{ stroke: "var(--line)" }} interval={0} />
          <YAxis tickFormatter={(v) => `${Math.round(v * 100)}%`} tickLine={false} axisLine={false} domain={[0, 1]} ticks={[0, 0.25, 0.5, 0.75, 1]} />
          <Tooltip content={<ChartTooltip format={(v) => pct(v, 2)} />} />
          <Legend iconType="square" iconSize={10} wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
          <Bar dataKey="ANN" fill="var(--chart-a)" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
            <LabelList dataKey="ANN" position="top" formatter={(v: unknown) => pct(Number(v), 1)} className="fill-text-2 text-[10.5px] tabular" />
          </Bar>
          <Bar dataKey="TextCNN" fill="var(--chart-b)" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
            <LabelList dataKey="TextCNN" position="top" formatter={(v: unknown) => pct(Number(v), 1)} className="fill-text-2 text-[10.5px] tabular" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Train vs validation curve for one metric across epochs. */
export function HistoryChart({ history, metric, label, percent = true, height = 220 }: {
  history: Record<string, number>[]; metric: string; label: string; percent?: boolean; height?: number;
}) {
  const fmt = (v: number) => (percent ? pct(v, 1) : v.toFixed(3));
  const data = history.map((h) => ({ epoch: `Epoch ${h.epoch}`, Train: h[`train_${metric}`], Validation: h[`val_${metric}`] }));
  return (
    <div role="img" aria-label={`${label} by epoch: ${data.map((d) => `${d.epoch} train ${fmt(d.Train)}, validation ${fmt(d.Validation)}`).join("; ")}`}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 10, right: 16, bottom: 4, left: -8 }}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="epoch" tickLine={false} axisLine={{ stroke: "var(--line)" }} />
          <YAxis tickFormatter={(v) => (percent ? `${Math.round(v * 100)}%` : v.toFixed(1))} tickLine={false} axisLine={false} domain={["auto", "auto"]} width={48} />
          <Tooltip content={<ChartTooltip format={fmt} />} />
          <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} formatter={legendText} />
          <Line type="linear" dataKey="Train" stroke="var(--chart-a)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "var(--surface)" }} isAnimationActive={false} />
          <Line type="linear" dataKey="Validation" stroke="var(--chart-b)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: "var(--surface)" }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Confusion matrix: sequential single-hue ramp keyed to the row (recall) share. */
export function ConfusionMatrix({ matrix, labels, title }: { matrix: number[][]; labels: string[]; title: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-separate border-spacing-[3px] text-xs" aria-label={`${title} confusion matrix (rows actual, columns predicted)`}>
        <thead>
          <tr>
            <th className="w-24 p-1 text-left font-normal text-text-3"><span className="sr-only">Actual \ Predicted</span></th>
            {labels.map((l) => <th key={l} scope="col" className="p-1 text-center font-medium text-text-2">{cap(l)}</th>)}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const rowSum = row.reduce((a, b) => a + b, 0) || 1;
            return (
              <tr key={labels[i]}>
                <th scope="row" className="pr-2 text-right font-medium text-text-2">{cap(labels[i])}</th>
                {row.map((v, j) => {
                  const share = v / rowSum;
                  const mix = Math.round(8 + share * 84);
                  const strong = mix > 74; // white text only on the darkest cells
                  return (
                    <td key={j} title={`Actual ${labels[i]}, predicted ${labels[j]}: ${num(v)} (${pct(share)} of row)`}
                      className={cn("h-12 min-w-14 rounded-[4px] text-center align-middle tabular", i === j && "ring-1 ring-inset ring-text/25", strong ? "text-white" : "text-text")}
                      style={{ background: `color-mix(in oklab, var(--cm-ink) ${mix}%, var(--surface-2))` }}>
                      <div className="font-medium">{num(v)}</div>
                      <div className={cn("text-[10px]", strong ? "text-white/85" : "text-text-2")}>{pct(share, 0)}</div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-text-3">Rows are actual labels, columns are predictions. Shading shows the share of each actual class; the outlined diagonal is correct predictions.</p>
    </div>
  );
}
