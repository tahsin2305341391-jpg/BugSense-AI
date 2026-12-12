import { ArrowUpRight } from "lucide-react";
import { PageHeader, ErrorState, Stat } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { DistributionBars } from "@/components/charts/Charts";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { CLASSES, TASK_LABEL, type Task } from "@/lib/types";
import { num, pct } from "@/lib/utils";

const COLUMNS: Record<string, string> = {
  id: "Unique GitHub issue identifier, used to remove duplicates.",
  repo: "Source repository. Used to group the train / validation / test split.",
  title: "Issue title. Combined with the body to form the model input.",
  body: "Issue description (markdown, logs, code).",
  labels: "Original GitHub labels. Keyword rules turn these into the weak issue category.",
  priority: "Dataset-provided priority, normalised to low / medium / high.",
  severity: "Dataset-provided severity, normalised to minor / major / critical.",
};

const PIPELINE = [
  { title: "Load and validate", body: "Read the Parquet file (130.98 MB) and check the required columns exist." },
  { title: "Clean text", body: "Missing title or body becomes an empty string; title and body are joined and whitespace collapsed." },
  { title: "Normalise labels", body: "Aliases are mapped (P0/urgent → high, blocker → critical, trivial → minor…). Rows outside the three valid classes are dropped — none were." },
  { title: "Derive category", body: "The first matching keyword group in the GitHub labels decides: bug, feature, question, documentation, otherwise other." },
  { title: "Split by repository", body: "GroupShuffleSplit keeps each repository in exactly one split, with zero repository overlap." },
  { title: "Tokenise and encode", body: "Lower-case, regex tokenise, build a 30,000-token vocabulary from training text only, then truncate or pad to 160 ids." },
];

export default function Dataset() {
  const { data, error, loading, reload } = useApi("dataset", api.dataset, { cache: true });
  if (error) return (<><PageHeader title="Dataset analytics" /><ErrorState error={error} onRetry={reload} /></>);
  if (loading || !data) return (<><PageHeader title="Dataset analytics" /><div className="grid gap-4 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}</div><Skeleton className="mt-4 h-72" /></>);

  const s = data.splits;
  const total = s.train + s.validation + s.test;
  const tasks: Task[] = ["priority", "severity", "issue_category"];

  return (
    <>
      <PageHeader title="Dataset analytics"
        description={<>GitHub issues from the public <a href={data.dataset.url} target="_blank" rel="noreferrer" className="text-indigo hover:underline">{data.dataset.name}</a> dataset. Every figure on this page was recorded by the training notebook.</>}
        actions={<Button variant="outline" asChild><a href={data.dataset.url} target="_blank" rel="noreferrer">Open on Hugging Face <ArrowUpRight /></a></Button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total records" value={num(data.rows.raw)} hint={`${num(data.rows.removed_by_cleaning)} removed by cleaning`} />
        <Stat label="Repositories" value={num(data.dataset.unique_repositories)} hint="Each in exactly one split" />
        <Stat label="Vocabulary" value={num(data.preprocessing.vocab_size)} hint="Built from training split" />
        <Stat label="Sequence length" value={data.preprocessing.max_len} hint="Tokens per issue (padded)" />
      </div>

      <Card className="mt-4">
        <CardHeader><div><CardTitle>Train, validation and test split</CardTitle><CardDescription>{s.method}. Ratios differ from 70/15/15 because whole repositories move together.</CardDescription></div></CardHeader>
        <CardContent>
          <div className="flex h-10 overflow-hidden rounded-md" role="img" aria-label={`Train ${num(s.train)}, validation ${num(s.validation)}, test ${num(s.test)}`}>
            {[["Train", s.train, "var(--indigo)"], ["Validation", s.validation, "var(--chart-a)"], ["Test", s.test, "var(--chart-b)"]].map(([k, v, c], i) => (
              <div key={k as string} className="flex items-center px-3 text-xs font-medium text-white" style={{ width: `${((v as number) / total) * 100}%`, background: c as string, marginLeft: i ? 2 : 0 }}>
                {pct((v as number) / total)}
              </div>
            ))}
          </div>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            {[["Train", s.train, "var(--indigo)", "Used to fit weights and build the vocabulary."], ["Validation", s.validation, "var(--chart-a)", "Used for early stopping and model selection."], ["Test", s.test, "var(--chart-b)", "Held out; reported metrics come from here."]].map(([k, v, c, d]) => (
              <div key={k as string} className="flex gap-3">
                <span className="mt-1.5 size-2.5 shrink-0 rounded-sm" style={{ background: c as string }} />
                <div><dt className="text-[13px] text-text-2">{k}</dt><dd className="tabular text-xl font-semibold">{num(v as number)}</dd><p className="mt-0.5 text-xs text-text-3">{d}</p></div>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-text-3">Repository overlap — train/validation: {s.repo_overlap.train_validation}, train/test: {s.repo_overlap.train_test}, validation/test: {s.repo_overlap.validation_test}.</p>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {tasks.map((t) => (
          <Card key={t}>
            <CardHeader><div><CardTitle>{TASK_LABEL[t]} distribution</CardTitle><CardDescription>{t === "issue_category" ? "Weak label from GitHub label keywords." : "Normalised dataset label."}</CardDescription></div></CardHeader>
            <CardContent>
              <Tabs defaultValue="full">
                <TabsList aria-label={`${TASK_LABEL[t]} subset`}><TabsTrigger value="full">All 114,073</TabsTrigger><TabsTrigger value="test">Test set</TabsTrigger></TabsList>
                <TabsContent value="full"><DistributionBars data={data.label_distribution_full[t]} order={CLASSES[t]} height={CLASSES[t].length * 34 + 16} color="var(--indigo)" ariaLabel={`${TASK_LABEL[t]} in full dataset`} /></TabsContent>
                <TabsContent value="test"><DistributionBars data={data.label_distribution_test[t]} order={CLASSES[t]} height={CLASSES[t].length * 34 + 16} color="var(--chart-b)" ariaLabel={`${TASK_LABEL[t]} in test set`} /></TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-text-3">
        Class counts per training and validation split were not exported by the notebook, so only the full dataset and the test set (from classification-report supports) are shown. Imbalance is severe: {pct(data.label_distribution_full.priority.low / data.rows.raw)} of issues are low priority, so training used class-weighted cross-entropy.
      </p>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>Features</CardTitle><CardDescription>{data.dataset.columns.length} columns, {data.dataset.format}.</CardDescription></div></CardHeader>
          <CardContent>
            <dl className="divide-y divide-line">
              {data.dataset.columns.map((c) => (
                <div key={c} className="grid grid-cols-[88px_1fr] gap-3 py-2.5">
                  <dt className="font-mono text-[12.5px] text-text">{c}</dt>
                  <dd className="text-[13px] leading-relaxed text-text-2">{COLUMNS[c] ?? ""}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Why split by repository?</CardTitle></div></CardHeader>
          <CardContent className="space-y-3 text-[13px] leading-relaxed text-text-2">
            <p>Issues from the same project share vocabulary, templates and labelling habits. With a random split, a model can score well by recognising the project rather than understanding the issue.</p>
            <p>Grouping by repository means the test score measures how the models handle projects they have never seen — closer to how a triage tool would be used, and a harder benchmark.</p>
            <p>It also explains the gap between training and validation curves: the repositories differ in style and label distribution.</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><div><CardTitle>Preprocessing pipeline</CardTitle><CardDescription>The same steps are re-implemented in the backend for inference.</CardDescription></div></CardHeader>
        <CardContent>
          <ol className="grid gap-x-8 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
            {PIPELINE.map((p, i) => (
              <li key={p.title} className="flex gap-3">
                <span className="tabular grid size-6 shrink-0 place-items-center rounded-full border border-line-strong text-xs text-text-2">{i + 1}</span>
                <div><p className="text-[13px] font-semibold">{p.title}</p><p className="mt-1 text-[13px] leading-relaxed text-text-2">{p.body}</p></div>
              </li>
            ))}
          </ol>
          <div className="mt-6 rounded-md bg-surface-2 p-3">
            <p className="text-xs text-text-3">Tokenizer regex</p>
            <code className="mt-1 block break-all font-mono text-[12.5px] text-text">{data.preprocessing.tokenizer_regex}</code>
          </div>
        </CardContent>
      </Card>
      <p className="mt-4 text-[11px] text-text-3">{data.source}</p>
    </>
  );
}
