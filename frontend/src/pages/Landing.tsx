import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowUpRight, Boxes, Braces, Database, FileDown, FlaskConical, GitBranch, History, Layers, Loader2, Play, ScanText, ShieldCheck, Sparkles,
} from "lucide-react";
import { Logo, GithubIcon } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { ProbabilityBars, TokenStrip } from "@/components/Readout";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/useApi";
import { api, ApiError } from "@/lib/api";
import { EXAMPLES, PROJECT } from "@/lib/project";
import type { Prediction, Task, TaskResult } from "@/lib/types";
import { TASK_LABEL } from "@/lib/types";
import { cap, num, pct } from "@/lib/utils";

/** Output recorded in the training notebook (cell 31) for the ANN on EXAMPLES[0]. Shown until a live run replaces it. */
const RECORDED: Record<Task, TaskResult> = {
  priority: { prediction: "low", confidence: 0.6814116835594177, probabilities: { low: 0.6814116835594177, medium: 0.26156967878341675, high: 0.05701863765716553 } },
  severity: { prediction: "critical", confidence: 0.990772008895874, probabilities: { minor: 0.004899622872471809, major: 0.004328419920057058, critical: 0.990772008895874 } },
  issue_category: { prediction: "bug", confidence: 0.9733030796051025, probabilities: { bug: 0.9733030796051025, feature: 0.0012758668744936585, question: 0.007089944556355476, documentation: 0.004039152525365353, other: 0.014292015694081783 } },
};

function HeroReadout() {
  const [live, setLive] = useState<Prediction | null>(null);
  const [busy, setBusy] = useState(false);
  const ex = EXAMPLES[0];
  const results: Record<Task, TaskResult> = live ?? RECORDED;

  async function run() {
    setBusy(true);
    try {
      setLive(await api.predict({ title: ex.title, body: ex.body, model: "ann" }));
      toast.success("Prediction saved", { description: "The ANN ran on the backend. You'll find it in History." });
    } catch (e) {
      toast.error("Prediction failed", { description: e instanceof ApiError ? e.message : String(e) });
    } finally { setBusy(false); }
  }

  return (
    <div className="rounded-xl border border-line bg-surface shadow-[0_24px_60px_-30px_rgba(10,18,34,0.45)]">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex items-center gap-2 text-[13px]">
          <ScanText className="size-4 text-indigo" />
          <span className="whitespace-nowrap font-medium">Triage readout</span>
          <span className="text-text-3">ANN</span>
        </div>
        <span className="text-right text-xs text-text-3">{live ? `Live · ${live.inference_ms.toFixed(1)} ms` : <><span className="hidden sm:inline">Recorded in </span>training notebook</>}</span>
      </div>
      <div className="space-y-4 p-5">
        <div>
          <p className="text-[15px] font-semibold leading-snug">{ex.title}</p>
          <p className="mt-1 text-[13px] leading-relaxed text-text-2">{ex.body}</p>
        </div>
        {live?.tokens ? <TokenStrip tokens={live.tokens} limit={24} /> : (
          <p className="rounded-md border border-dashed border-line-strong px-3 py-2 text-xs text-text-3">
            Run the model live to see the exact tokens it receives.
          </p>
        )}
        <div className="grid gap-4 border-t border-line pt-4">
          {(Object.keys(TASK_LABEL) as Task[]).map((t) => (
            <div key={t}>
              <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                <span className="text-text-2">{TASK_LABEL[t]}</span>
                <span><span className="font-semibold">{cap(results[t].prediction)}</span> <span className="tabular text-text-3">{pct(results[t].confidence)}</span></span>
              </div>
              <ProbabilityBars task={t} result={results[t]} compact />
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-xs text-text-3">{live ? `Saved as prediction #${live.id}` : "Percentages are softmax outputs, not guaranteed correctness."}</p>
          <Button size="sm" variant="outline" onClick={run} disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <Play />}{live ? "Run again" : "Run live on the backend"}
          </Button>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Layers, title: "Three predictions per issue", body: "Priority, severity and issue category come from one forward pass through a multi-task network." },
  { icon: Braces, title: "Training-identical preprocessing", body: "The same regex tokenizer, 30,000-token vocabulary and 160-token padding used in training — verified against the notebook's recorded output." },
  { icon: GitBranch, title: "ANN and TextCNN side by side", body: "Switch models per prediction and compare their held-out test results, curves and confusion matrices." },
  { icon: History, title: "Persistent history", body: "Every prediction is stored in SQLite with search, filters, sorting and CSV export." },
  { icon: ShieldCheck, title: "Honest by design", body: "No mock outputs. If checkpoints are missing the API says so and refuses to predict." },
  { icon: FileDown, title: "Shareable reports", body: "Copy a result or download a Markdown report with every class probability." },
];

const STEPS = [
  { title: "Paste an issue", body: "A title and optional description, as you'd write it on GitHub." },
  { title: "Tokenise and encode", body: "Lower-cased, split by the training regex, mapped to vocabulary ids and padded to 160." },
  { title: "Run the network", body: "The selected PyTorch model produces three sets of logits on the CPU; softmax turns them into probabilities." },
  { title: "Triage and store", body: "The top class per task is saved, and a keyword rule suggests which team should look first." },
];

export default function Landing() {
  const ds = useApi("dataset", api.dataset, { cache: true });
  const metrics = useApi("metrics", api.metrics, { cache: true });
  const ann = metrics.data?.models.ann.test_metrics;
  const cnn = metrics.data?.models.textcnn.test_metrics;

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-5">
          <Link to="/" aria-label="BugSense AI home"><Logo /></Link>
          <nav aria-label="Sections" className="hidden items-center gap-5 text-[13px] text-text-2 md:flex">
            <a href="#how" className="hover:text-text">How it works</a>
            <a href="#models" className="hover:text-text">Models</a>
            <a href="#data" className="hover:text-text">Dataset</a>
            <Link to="/app/about" className="hover:text-text">Team</Link>
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="icon" asChild><a href={PROJECT.repo} target="_blank" rel="noreferrer" aria-label="GitHub repository"><GithubIcon /></a></Button>
            <ThemeToggle />
            <Button size="sm" asChild className="ml-1"><Link to="/app">Open dashboard</Link></Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-16 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-text-2">
              <FlaskConical className="size-3.5 text-indigo" /> Machine Learning II course project
            </p>
            <h1 className="text-[40px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[54px]">
              Read the issue. Predict how urgent it is. Send it to the right team.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-text-2">
              BugSense AI classifies GitHub issues with two neural networks trained on {ds.data ? num(ds.data.rows.raw) : "114,073"} real issues — predicting priority, severity and category, with every probability shown.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="lg" variant="accent" asChild><Link to="/app/predict"><Sparkles /> Classify an issue</Link></Button>
              <Button size="lg" variant="outline" asChild><Link to="/app/models">See model results</Link></Button>
            </div>
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
              {[
                ["Issues", ds.data ? num(ds.data.rows.raw) : null],
                ["Repositories", ds.data ? num(ds.data.dataset.unique_repositories) : null],
                ["ANN priority acc.", ann ? pct(ann.priority_accuracy) : null],
              ].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs text-text-3">{k}</dt>
                  <dd className="tabular mt-1 text-xl font-semibold tracking-tight">{v ?? <Skeleton className="h-6 w-16" />}</dd>
                </div>
              ))}
            </dl>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.1 }}>
            <HeroReadout />
          </motion.div>
        </div>
      </section>

      {/* Intro */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-[1fr_1.4fr]">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">Triage is the slowest part of fixing a bug.</h2>
          <div className="space-y-4 text-[15px] leading-relaxed text-text-2">
            <p>Maintainers of busy repositories read every new issue to decide how urgent it is and who should own it. BugSense AI explores how far deep learning can automate that first read, using only the text of the issue.</p>
            <p>It is an experimental baseline built for a university course: the results are measured on repositories the models never saw during training, and the limitations are stated wherever the numbers appear.</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <h2 className="text-2xl font-semibold tracking-[-0.02em]">How a prediction is made</h2>
        <p className="mt-2 max-w-2xl text-[15px] text-text-2">Four steps, all on the backend, typically in a few milliseconds on a CPU.</p>
        <ol className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="bg-surface p-6">
              <span className="tabular grid size-7 place-items-center rounded-full border border-line-strong text-xs font-medium text-text-2">{i + 1}</span>
              <h3 className="mt-4 text-[15px] font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-text-2">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Models */}
      <section id="models" className="scroll-mt-20 border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">Two architectures, one held-out test set</h2>
          <p className="mt-2 max-w-2xl text-[15px] text-text-2">Both models share the embedding size, vocabulary and three output heads. They differ in how they read the token sequence.</p>
          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {([["ann", ann, "Averages every token embedding into one vector, then classifies it with two dense layers. Fast and order-agnostic.", true],
               ["textcnn", cnn, "Slides convolution filters of width 3, 4 and 5 across the sequence to detect short phrases, then max-pools.", false]] as const).map(([key, m, body, selected]) => (
              <div key={key} className="rounded-lg border border-line bg-bg p-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{key === "ann" ? "ANN" : "TextCNN"}</h3>
                  {selected && <span className="rounded-sm bg-signal-soft px-1.5 py-0.5 text-xs font-medium text-signal">Selected baseline</span>}
                </div>
                <p className="mt-2 text-[14px] leading-relaxed text-text-2">{body}</p>
                <dl className="mt-6 grid grid-cols-4 gap-3 border-t border-line pt-5">
                  {[["Priority", m?.priority_accuracy], ["Severity", m?.severity_accuracy], ["Category", m?.issue_category_accuracy], ["Macro-F1", m?.mean_macro_f1]].map(([k, v]) => (
                    <div key={k as string}>
                      <dt className="text-xs text-text-3">{k}</dt>
                      <dd className="tabular mt-1 font-semibold">{v == null ? <Skeleton className="h-5 w-12" /> : pct(v as number)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-text-3">Test-set accuracy per task and mean macro-F1, read from the exported experiment summary. The ANN was selected by validation mean macro-F1.</p>
        </div>
      </section>

      {/* Dataset */}
      <section id="data" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em]">Trained on real GitHub issues</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-text-2">
              The public <a className="text-indigo hover:underline" href={PROJECT.dataset} target="_blank" rel="noreferrer">victor-betus/github-issues-dataset</a> on Hugging Face. Issues were split by repository, so the test set only contains projects the models never saw.
            </p>
            <Button variant="outline" className="mt-6" asChild><Link to="/app/dataset"><Database /> Explore the dataset</Link></Button>
          </div>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line">
            {[["Total issues", ds.data?.rows.raw], ["Training", ds.data?.splits.train], ["Validation", ds.data?.splits.validation], ["Test", ds.data?.splits.test]].map(([k, v]) => (
              <div key={k as string} className="bg-surface p-6">
                <dt className="text-[13px] text-text-2">{k}</dt>
                <dd className="tabular mt-2 text-3xl font-semibold tracking-[-0.02em]">{v == null ? <Skeleton className="h-8 w-24" /> : num(v as number)}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="text-2xl font-semibold tracking-[-0.02em]">What's in the application</h2>
          <div className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <Icon className="size-5 text-indigo" />
                <h3 className="mt-3 text-[15px] font-semibold">{title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-text-2">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-xl border border-line bg-surface p-8 md:flex-row md:items-center md:p-10">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.02em]">Try it on an issue from your own project.</h2>
            <p className="mt-2 text-[15px] text-text-2">Paste a title and description; both models are one click away.</p>
          </div>
          <div className="flex gap-3">
            <Button size="lg" variant="accent" asChild><Link to="/app/predict"><Sparkles /> Open Prediction Studio</Link></Button>
            <Button size="lg" variant="outline" asChild><Link to="/app/architecture"><Boxes /> Architecture</Link></Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-[13px] text-text-3 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3"><Logo /><span>Deep learning issue triage — a Machine Learning II project.</span></div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/app/about" className="hover:text-text">Tahsin &amp; Tasmim Jewel Joya</Link>
            <a href={PROJECT.dataset} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-text">Dataset <ArrowUpRight className="size-3.5" /></a>
            <a href={PROJECT.repo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-text"><GithubIcon className="size-3.5" /> Source</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
