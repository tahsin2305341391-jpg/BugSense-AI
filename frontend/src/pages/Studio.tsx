import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { toast } from "sonner";
import { AlertTriangle, Check, Clock, Copy, Cpu, Download, Eraser, Info, Loader2, RotateCcw, ScanText, Sparkles, Users } from "lucide-react";
import { PageHeader } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ResultTile, TokenStrip } from "@/components/Readout";
import { useApi } from "@/hooks/useApi";
import { api, ApiError } from "@/lib/api";
import { EXAMPLES } from "@/lib/project";
import type { ModelName, Prediction, Task } from "@/lib/types";
import { CLASSES, MODEL_LABEL, TASK_LABEL } from "@/lib/types";
import { cap, cn, downloadBlob, formatDate, pct } from "@/lib/utils";

const TITLE_MAX = 300;
const BODY_MAX = 20000;
const TASKS: Task[] = ["priority", "severity", "issue_category"];

export function validate(title: string, body: string): { title?: string; body?: string } {
  const e: { title?: string; body?: string } = {};
  if (title.trim().length < 3) e.title = "Enter a title of at least 3 characters.";
  else if (title.length > TITLE_MAX) e.title = `Keep the title under ${TITLE_MAX} characters.`;
  if (body.length > BODY_MAX) e.body = `Keep the description under ${BODY_MAX.toLocaleString()} characters.`;
  return e;
}

export function reportMarkdown(p: Prediction): string {
  const lines = [
    `# BugSense AI prediction report`, ``,
    `- Prediction ID: ${p.id}`, `- Timestamp: ${new Date(p.created_at).toISOString()}`,
    `- Model: ${MODEL_LABEL[p.model]}`, `- Inference time: ${p.inference_ms.toFixed(3)} ms`, ``,
    `## Issue`, ``, `**${p.title}**`, ``, p.body || "_No description provided._", ``, `## Predictions`, ``,
    `| Task | Prediction | Confidence (softmax) |`, `|---|---|---|`,
    ...TASKS.map((t) => `| ${TASK_LABEL[t]} | ${cap(p[t].prediction)} | ${pct(p[t].confidence, 2)} |`), ``,
    `## Class probabilities`, ``,
    ...TASKS.flatMap((t) => [`### ${TASK_LABEL[t]}`, ...CLASSES[t].map((c) => `- ${cap(c)}: ${pct(p[t].probabilities[c] ?? 0, 2)}`), ``]),
    `## Recommended team (rule-based)`, ``, `${p.recommended_team}`, ``,
    `_This suggestion comes from a keyword rule applied to the predicted category, not from a trained model._`, ``,
    `## Notes`, ``,
    `- Confidence values are softmax probabilities from an experimental baseline model; they are not guarantees of correctness.`,
    `- Issue category is weakly derived from GitHub labels; priority/severity training labels may include inferred values.`,
  ];
  return lines.join("\n");
}

function summaryText(p: Prediction) {
  return [
    `BugSense AI — ${MODEL_LABEL[p.model]} prediction #${p.id}`,
    `Issue: ${p.title}`,
    ...TASKS.map((t) => `${TASK_LABEL[t]}: ${cap(p[t].prediction)} (${pct(p[t].confidence)} softmax)`),
    `Recommended team (rule-based): ${p.recommended_team}`,
    `Inference: ${p.inference_ms.toFixed(2)} ms · ${new Date(p.created_at).toLocaleString()}`,
  ].join("\n");
}

function ModelPicker({ value, onChange }: { value: ModelName; onChange: (m: ModelName) => void }) {
  const models = useApi("models", api.models, { cache: true });
  const opts: ModelName[] = ["ann", "textcnn"];
  return (
    <div role="radiogroup" aria-label="Model" className="grid grid-cols-2 gap-2">
      {opts.map((m) => {
        const info = models.data?.models.find((x) => x.name === m);
        const unavailable = info && !info.loaded;
        const active = value === m;
        return (
          <button key={m} type="button" role="radio" aria-checked={active} disabled={!!unavailable} onClick={() => onChange(m)}
            className={cn("rounded-md border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              active ? "border-indigo bg-indigo-soft" : "border-line-strong bg-surface hover:bg-surface-2")}>
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">{MODEL_LABEL[m]}</span>
              {info?.selected && <span className="text-[11px] text-indigo">Baseline</span>}
            </span>
            <span className="mt-0.5 block text-xs text-text-3">
              {unavailable ? "Unavailable" : info?.test_metrics ? `Test macro-F1 ${pct(info.test_metrics.mean_macro_f1)}` : m === "ann" ? "Mean-pooled embeddings" : "Convolutional n-grams"}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function Studio() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [model, setModel] = useState<ModelName>("ann");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Prediction | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [copied, setCopied] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const errors = validate(title, body);
  const showErrors = touched;

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) {
      if (errors.title) titleRef.current?.focus();
      else bodyRef.current?.focus();
      return;
    }
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const p = await api.predict({ title, body, model });
      setResult(p);
      toast.success("Prediction saved", { description: `${MODEL_LABEL[p.model]} classified the issue in ${p.inference_ms.toFixed(1)} ms.` });
    } catch (err) {
      const apiErr = err instanceof ApiError ? err : new ApiError(0, "unknown", String(err));
      setError(apiErr);
      toast.error("Prediction failed", { description: apiErr.message });
    } finally { setBusy(false); }
  }

  function clearInputs() { setTitle(""); setBody(""); setTouched(false); titleRef.current?.focus(); }
  function resetAll() { clearInputs(); setModel("ann"); setResult(null); setError(null); }

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(summaryText(result));
      setCopied(true); setTimeout(() => setCopied(false), 1500);
      toast.success("Results copied");
    } catch { toast.error("Couldn't copy", { description: "Your browser blocked clipboard access." }); }
  }

  function download() {
    if (!result) return;
    downloadBlob(reportMarkdown(result), `bugsense-prediction-${result.id}.md`, "text/markdown");
    toast.success("Report downloaded");
  }

  return (
    <>
      <PageHeader title="Prediction Studio" description="Describe an issue and choose a model. The text is sent to the backend, tokenised exactly as in training and classified by the trained PyTorch network." />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="self-start">
          <form onSubmit={submit} noValidate onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit(); }}>
            <CardContent className="space-y-5 pt-5">
              <div>
                <p className="mb-2 text-[13px] font-medium">Start from an example</p>
                <div className="flex flex-wrap gap-1.5">
                  {EXAMPLES.map((ex) => (
                    <button key={ex.label} type="button" onClick={() => { setTitle(ex.title); setBody(ex.body); setTouched(false); }}
                      className="rounded-full border border-line-strong px-2.5 py-1 text-xs text-text-2 transition-colors hover:border-indigo hover:text-text">
                      {ex.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between"><Label htmlFor="title">Issue title</Label><span className={cn("tabular text-xs", title.length > TITLE_MAX ? "text-bad" : "text-text-3")}>{title.length}/{TITLE_MAX}</span></div>
                <Input id="title" ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title && setTouched(true)}
                  placeholder="e.g. Crash when saving a file with unicode name" aria-invalid={showErrors && !!errors.title} aria-required="true" aria-describedby={showErrors && errors.title ? "title-err" : undefined} />
                {showErrors && errors.title && <p id="title-err" className="text-xs text-bad">{errors.title}</p>}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between"><Label htmlFor="body">Description <span className="font-normal text-text-3">(optional)</span></Label><span className={cn("tabular text-xs", body.length > BODY_MAX ? "text-bad" : "text-text-3")}>{body.length.toLocaleString()}/{BODY_MAX.toLocaleString()}</span></div>
                <Textarea id="body" ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} rows={8}
                  placeholder="Steps to reproduce, expected and actual behaviour, logs…" aria-invalid={showErrors && !!errors.body} aria-describedby="body-help" />
                <p id="body-help" className={cn("text-xs", showErrors && errors.body ? "text-bad" : "text-text-3")}>
                  {showErrors && errors.body ? errors.body : "Only the first 160 tokens of title + description reach the model, matching training."}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="text-[13px] font-medium" id="model-label">Model</p>
                <ModelPicker value={model} onChange={setModel} />
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-5">
                <Button type="submit" variant="accent" disabled={busy}>
                  {busy ? <><Loader2 className="animate-spin" /> Classifying…</> : <><Sparkles /> Classify issue</>}
                </Button>
                <Button type="button" variant="outline" onClick={clearInputs} disabled={busy}><Eraser /> Clear</Button>
                <Button type="button" variant="ghost" onClick={resetAll} disabled={busy}><RotateCcw /> Reset</Button>
                <span className="ml-auto hidden text-xs text-text-3 sm:block">Ctrl / ⌘ + Enter</span>
              </div>
            </CardContent>
          </form>
        </Card>

        <div aria-live="polite" aria-busy={busy}>
          <AnimatePresence mode="wait">
            {busy && !result ? (
              <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
                <div className="grid gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />)}</div>
                <Skeleton className="h-24" /><Skeleton className="h-32" />
              </motion.div>
            ) : error && !result ? (
              <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className="border-bad/30">
                  <CardContent className="flex gap-3 pt-5">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0 text-bad" />
                    <div>
                      <p className="font-medium">{error.code === "model_unavailable" ? "The model isn't loaded on the server" : error.code === "network_error" ? "The API is unreachable" : "The prediction didn't go through"}</p>
                      <p className="mt-1 text-[13px] leading-relaxed text-text-2">{error.message}</p>
                      {error.code === "model_unavailable" && <p className="mt-2 text-[13px] text-text-2">Supply the trained checkpoints in <code className="font-mono text-xs">models/</code> and restart the backend. No substitute predictions are generated.</p>}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ) : result ? (
              <motion.div key={`r${result.id}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={cn("space-y-4", busy && "opacity-60")}>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-2">
                  <span className="inline-flex items-center gap-1.5"><Cpu className="size-3.5 text-text-3" />{MODEL_LABEL[result.model]}</span>
                  <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5 text-text-3" />{result.inference_ms.toFixed(2)} ms inference</span>
                  <span>{formatDate(result.created_at)}</span>
                  <span className="text-text-3">#{result.id}</span>
                  <div className="ml-auto flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={copy}>{copied ? <Check /> : <Copy />} Copy</Button>
                    <Button size="sm" variant="outline" onClick={download}><Download /> Report</Button>
                  </div>
                </div>
                <div className="grid gap-3">
                  {TASKS.map((t) => <ResultTile key={t} task={t} result={result[t]} />)}
                </div>
                <Card>
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <span className="grid size-9 place-items-center rounded-md bg-surface-2"><Users className="size-4 text-text-2" /></span>
                      <div><CardTitle>{result.recommended_team}</CardTitle><CardDescription className="mt-0">Recommended team</CardDescription></div>
                    </div>
                    <Badge variant="warn">Rule-based</Badge>
                  </CardHeader>
                  <CardContent className="pt-3 text-[13px] leading-relaxed text-text-2">
                    Chosen by a keyword rule from the predicted category ({cap(result.issue_category.prediction)}) and words such as “api”, “database” or “button”. It is not a trained model.
                  </CardContent>
                </Card>
                {result.tokens && (
                  <Card>
                    <CardHeader><div><CardTitle className="flex items-center gap-2"><ScanText className="size-4 text-indigo" />What the model saw</CardTitle><CardDescription>The token sequence after training-identical preprocessing. Dashed tokens are outside the 30,000-word vocabulary.</CardDescription></div></CardHeader>
                    <CardContent><TokenStrip tokens={result.tokens} limit={80} /></CardContent>
                  </Card>
                )}
                <p className="flex gap-2 text-xs leading-relaxed text-text-3">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  <span>Percentages are softmax outputs of an experimental baseline and show relative preference between classes, not the probability of being correct. Check <Link to="/app/models" className="text-indigo hover:underline">model results</Link> for measured accuracy.</span>
                </p>
              </motion.div>
            ) : (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <Card className="border-dashed">
                  <CardContent className="py-14 text-center">
                    <div className="mx-auto mb-4 grid size-11 place-items-center rounded-lg border border-line bg-surface-2"><Sparkles className="size-5 text-text-3" /></div>
                    <p className="text-sm font-semibold">Results appear here</p>
                    <p className="mx-auto mt-1 max-w-sm text-[13px] leading-relaxed text-text-3">Enter an issue title, or pick an example, then classify it. You'll see priority, severity and category with every class probability.</p>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  );
}
