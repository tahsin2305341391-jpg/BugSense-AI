import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Eye, Inbox, Search, SearchX, Sparkles, Trash2, X } from "lucide-react";
import { PageHeader, ErrorState, EmptyState } from "@/components/states";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/dialog";
import { ProbabilityBars, TokenStrip } from "@/components/Readout";
import { useApi } from "@/hooks/useApi";
import { api, ApiError, type HistoryQuery } from "@/lib/api";
import type { Task } from "@/lib/types";
import { CLASSES, MODEL_LABEL, TASK_LABEL } from "@/lib/types";
import { cap, cn, downloadBlob, formatDate, pct } from "@/lib/utils";

const ALL = "all";
const opt = (vals: string[], label: string) => [{ value: ALL, label }, ...vals.map((v) => ({ value: v, label: cap(v) }))];

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

function Detail({ id, onDelete }: { id: number; onDelete: () => void }) {
  const { data, error, loading, reload } = useApi(`pred-${id}`, () => api.prediction(id));
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (loading || !data) return <div className="space-y-3"><Skeleton className="h-6 w-3/4" /><Skeleton className="h-24" /><Skeleton className="h-40" /></div>;
  return (
    <div className="space-y-5">
      <div>
        <p className="font-semibold">{data.title}</p>
        <p className="mt-1.5 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-text-2">{data.body || <span className="italic text-text-3">No description.</span>}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 rounded-md bg-surface-2 p-3 text-[13px] sm:grid-cols-4">
        <div><dt className="text-xs text-text-3">Model</dt><dd className="font-medium">{MODEL_LABEL[data.model]}</dd></div>
        <div><dt className="text-xs text-text-3">Inference</dt><dd className="tabular font-medium">{data.inference_ms.toFixed(2)} ms</dd></div>
        <div className="col-span-2"><dt className="text-xs text-text-3">Created</dt><dd className="font-medium">{formatDate(data.created_at)}</dd></div>
      </dl>
      <div className="grid gap-5 sm:grid-cols-3">
        {(["priority", "severity", "issue_category"] as Task[]).map((t) => (
          <div key={t}>
            <p className="text-xs text-text-3">{TASK_LABEL[t]}</p>
            <p className="mb-2 font-semibold">{cap(data[t].prediction)} <span className="tabular text-[13px] font-normal text-text-3">{pct(data[t].confidence)}</span></p>
            <ProbabilityBars task={t} result={data[t]} compact />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 rounded-md border border-line p-3">
        <div><p className="text-xs text-text-3">Recommended team</p><p className="text-sm font-medium">{data.recommended_team}</p></div>
        <Badge variant="warn">Rule-based</Badge>
      </div>
      {data.tokens?.sequence && <div><p className="mb-2 text-xs text-text-3">Tokens sent to the model</p><TokenStrip tokens={data.tokens} limit={60} /></div>}
      <div className="flex justify-end border-t border-line pt-4"><Button variant="outline" onClick={onDelete} className="text-bad"><Trash2 /> Delete prediction</Button></div>
    </div>
  );
}

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const [filters, setFilters] = useState({ category: ALL, priority: ALL, severity: ALL, model: ALL });
  const [sort, setSort] = useState<{ key: NonNullable<HistoryQuery["sort"]>; order: "asc" | "desc" }>({ key: "created_at", order: "desc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [toDelete, setToDelete] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const openId = params.get("open") ? Number(params.get("open")) : null;

  const query: HistoryQuery = useMemo(() => ({
    q: q || undefined, page, page_size: pageSize, sort: sort.key, order: sort.order,
    ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== ALL)),
  }), [q, page, pageSize, sort, filters]);
  const key = JSON.stringify(query);
  const { data, error, loading, reload } = useApi(`hist-${key}`, () => api.predictions(query));
  useEffect(() => { setPage(1); }, [q, filters, pageSize]);

  const activeFilters = Object.values(filters).filter((v) => v !== ALL).length + (q ? 1 : 0);
  const setFilter = (k: keyof typeof filters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const toggleSort = (k: typeof sort.key) => setSort((s) => ({ key: k, order: s.key === k && s.order === "desc" ? "asc" : "desc" }));
  const closeDetail = () => { params.delete("open"); setParams(params, { replace: true }); };

  async function confirmDelete() {
    if (toDelete == null) return;
    setDeleting(true);
    try {
      await api.deletePrediction(toDelete);
      toast.success("Prediction deleted", { description: `#${toDelete} was removed from history.` });
      if (openId === toDelete) closeDetail();
      setToDelete(null);
      if (data && data.items.length === 1 && page > 1) setPage((p) => p - 1); else reload();
    } catch (e) {
      toast.error("Couldn't delete", { description: e instanceof ApiError ? e.message : String(e) });
    } finally { setDeleting(false); }
  }

  const exportQuery = Object.fromEntries(Object.entries({ q: q || undefined, ...filters }).filter(([, v]) => v && v !== ALL));
  const [exporting, setExporting] = useState(false);
  async function exportCsv() {
    setExporting(true);
    try {
      const { text, filename } = await api.exportCsv(exportQuery);
      downloadBlob(text, filename, "text/csv;charset=utf-8");
      toast.success("CSV exported", { description: filename });
    } catch (e) {
      toast.error("Couldn't export", { description: e instanceof ApiError ? e.message : String(e) });
    } finally { setExporting(false); }
  }

  const SortHead = ({ k, children, className }: { k: typeof sort.key; children: string; className?: string }) => (
    <th scope="col" className={cn("px-3 py-2.5 font-medium", className)} aria-sort={sort.key === k ? (sort.order === "asc" ? "ascending" : "descending") : "none"}>
      <button onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 hover:text-text">
        {children}{sort.key === k && (sort.order === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
      </button>
    </th>
  );

  return (
    <>
      <PageHeader title="Prediction history" description="Predictions made from this browser, stored in SQLite. Other visitors can't see or delete them. Search, filter, open the details or export to CSV."
        actions={<Button variant="outline" onClick={exportCsv} disabled={exporting}><Download /> {exporting ? "Exporting…" : "Export CSV"}</Button>} />

      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-3" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search title or description" className="pl-9" aria-label="Search predictions" />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Select label="Category" value={filters.category} onValueChange={setFilter("category")} options={opt(CLASSES.issue_category, "All categories")} className="sm:w-40" />
            <Select label="Priority" value={filters.priority} onValueChange={setFilter("priority")} options={opt(CLASSES.priority, "All priorities")} className="sm:w-36" />
            <Select label="Severity" value={filters.severity} onValueChange={setFilter("severity")} options={opt(CLASSES.severity, "All severities")} className="sm:w-36" />
            <Select label="Model" value={filters.model} onValueChange={setFilter("model")} options={[{ value: ALL, label: "All models" }, { value: "ann", label: "ANN" }, { value: "textcnn", label: "TextCNN" }]} className="sm:w-32" />
          </div>
          {activeFilters > 0 && <Button variant="ghost" size="sm" onClick={() => { setSearch(""); setFilters({ category: ALL, priority: ALL, severity: ALL, model: ALL }); }}><X /> Clear filters</Button>}
        </div>

        {error ? <div className="p-4"><ErrorState error={error} onRetry={reload} /></div>
          : loading && !data ? <div className="space-y-2 p-4">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>
          : data && data.total === 0 ? (
            activeFilters ? <EmptyState icon={<SearchX />} title="No predictions match" description="Try a different search term or clear the filters." />
              : <EmptyState icon={<Inbox />} title="No predictions yet" description="Predictions you make in the studio are saved here automatically."
                  action={<Button variant="accent" asChild><Link to="/app/predict"><Sparkles /> Classify an issue</Link></Button>} />
          ) : data && (
            <>
              <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
                <table className="w-full min-w-[860px] text-[13px]">
                  <thead className="border-b border-line text-left text-xs text-text-3">
                    <tr>
                      <SortHead k="title" className="pl-4">Issue</SortHead>
                      <th scope="col" className="px-3 py-2.5 font-medium">Model</th>
                      <SortHead k="priority_confidence">Priority</SortHead>
                      <SortHead k="severity_confidence">Severity</SortHead>
                      <SortHead k="category_confidence">Category</SortHead>
                      <SortHead k="inference_ms">Time</SortHead>
                      <SortHead k="created_at">Created</SortHead>
                      <th scope="col" className="px-3 py-2.5 pr-4 text-right font-medium"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.items.map((p) => (
                      <tr key={p.id} className="group hover:bg-surface-2/60">
                        <td className="max-w-[300px] py-2.5 pl-4 pr-3">
                          <button className="block max-w-full truncate text-left font-medium hover:text-indigo" onClick={() => setParams({ open: String(p.id) })}>{p.title}</button>
                          <span className="text-xs text-text-3">#{p.id} · {p.recommended_team}</span>
                        </td>
                        <td className="px-3 text-text-2">{MODEL_LABEL[p.model]}</td>
                        <td className="px-3">{cap(p.priority)} <span className="tabular text-xs text-text-3">{pct(p.priority_confidence, 0)}</span></td>
                        <td className="px-3">{cap(p.severity)} <span className="tabular text-xs text-text-3">{pct(p.severity_confidence, 0)}</span></td>
                        <td className="px-3"><Badge variant="signal">{cap(p.category)}</Badge> <span className="tabular text-xs text-text-3">{pct(p.category_confidence, 0)}</span></td>
                        <td className="tabular px-3 text-text-2">{p.inference_ms.toFixed(1)} ms</td>
                        <td className="whitespace-nowrap px-3 text-text-2">{formatDate(p.created_at)}</td>
                        <td className="whitespace-nowrap px-3 pr-4 text-right">
                          <Button variant="ghost" size="icon" aria-label={`View prediction ${p.id}`} onClick={() => setParams({ open: String(p.id) })}><Eye /></Button>
                          <Button variant="ghost" size="icon" aria-label={`Delete prediction ${p.id}`} onClick={() => setToDelete(p.id)} className="hover:text-bad"><Trash2 /></Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-[13px] text-text-2 sm:flex-row">
                <span className="tabular">{(data.page - 1) * data.page_size + 1}–{Math.min(data.page * data.page_size, data.total)} of {data.total}</span>
                <div className="flex items-center gap-2">
                  <Select label="Rows per page" value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))} options={[10, 25, 50].map((n) => ({ value: String(n), label: `${n} / page` }))} className="h-8 w-28" />
                  <Button variant="outline" size="icon" className="size-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"><ChevronLeft /></Button>
                  <span className="tabular">Page {data.page} of {data.pages}</span>
                  <Button variant="outline" size="icon" className="size-8" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"><ChevronRight /></Button>
                </div>
              </div>
            </>
          )}
      </Card>

      <Dialog open={openId != null} onOpenChange={(o) => !o && closeDetail()}>
        {openId != null && <DialogContent title={`Prediction #${openId}`} description="Full model output and stored input"><Detail id={openId} onDelete={() => setToDelete(openId)} /></DialogContent>}
      </Dialog>

      <ConfirmDialog open={toDelete != null} onOpenChange={(o) => !o && setToDelete(null)} busy={deleting}
        title="Delete this prediction?" description={`Prediction #${toDelete} will be permanently removed from the database. This can't be undone.`}
        confirmLabel={deleting ? "Deleting…" : "Delete prediction"} onConfirm={confirmDelete} />
    </>
  );
}
