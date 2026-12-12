import { Fragment } from "react";
import { ArrowDown, ArrowRight, BrainCircuit, Database, LayoutDashboard, MonitorSmartphone, Server, Type, User, Waypoints } from "lucide-react";
import { PageHeader } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const FLOW = [
  { icon: User, title: "User input", detail: "Issue title, description and model choice", tone: "neutral" },
  { icon: MonitorSmartphone, title: "React frontend", detail: "Validates input, calls POST /api/predict", tone: "neutral" },
  { icon: Server, title: "FastAPI", detail: "Pydantic validation, CORS, request logging", tone: "indigo" },
  { icon: Type, title: "Text preprocessing", detail: "Join, lower-case, regex tokenise, map ids, pad to 160", tone: "indigo" },
  { icon: BrainCircuit, title: "ANN / TextCNN", detail: "PyTorch, eval mode, inference_mode, CPU", tone: "signal" },
  { icon: Waypoints, title: "Prediction", detail: "Softmax per head, top class, rule-based team", tone: "signal" },
  { icon: Database, title: "SQLite", detail: "SQLAlchemy stores input, outputs, probabilities", tone: "indigo" },
  { icon: LayoutDashboard, title: "Dashboard", detail: "Analytics, history, CSV export", tone: "neutral" },
] as const;

const TONE = {
  neutral: "border-line bg-surface",
  indigo: "border-indigo/40 bg-indigo-soft/50",
  signal: "border-signal/40 bg-signal-soft/60",
};

const ML_PIPELINE = [
  ["Dataset acquisition", "Download the 114,073-issue Parquet file from Hugging Face into Google Drive."],
  ["Cleaning and labels", "Normalise priority and severity aliases; derive the weak category from GitHub labels."],
  ["Repository split", "GroupShuffleSplit by repository into 73,932 / 17,125 / 23,016 issues."],
  ["Vocabulary and encoding", "Regex tokenizer, 30,000 most frequent training tokens, sequences of 160 ids."],
  ["Training in Colab", "AdamW (lr 2e-3), class-weighted cross-entropy summed over three heads, batch 128, early stopping."],
  ["Evaluation", "Accuracy, macro-F1, classification reports and confusion matrices on the test set."],
  ["Export", "best_ann.pt, best_textcnn.pt, vocabulary.json, model_config.json, histories and figures as a ZIP."],
  ["Deployment", "FastAPI loads both checkpoints once at startup (CPU); React UI served from Vercel, API from Render."],
];

const ENDPOINTS = [
  ["GET", "/api/health", "Model and database status"],
  ["POST", "/api/predict", "Classify an issue and store the result"],
  ["GET", "/api/models", "Loaded models, parameters and test metrics"],
  ["GET", "/api/metrics", "Histories, confusion matrices, reports"],
  ["GET", "/api/dataset/statistics", "Dataset counts and distributions"],
  ["GET", "/api/predictions", "Search, filter, sort, paginate history"],
  ["GET", "/api/predictions/{id}", "One stored prediction"],
  ["DELETE", "/api/predictions/{id}", "Remove a prediction"],
  ["GET", "/api/analytics", "Live statistics from the database"],
  ["GET", "/api/export/csv", "Download history as CSV"],
];

export default function Architecture() {
  return (
    <>
      <PageHeader title="System architecture" description="How a request travels from the browser to the trained network and back, and how the models were produced in the first place." />

      <Card>
        <CardHeader><div><CardTitle>Request flow</CardTitle><CardDescription>Grey runs in the browser, indigo in the API service, blue is the model itself.</CardDescription></div></CardHeader>
        <CardContent>
          <ol className="grid items-stretch gap-2 md:grid-cols-[repeat(4,minmax(0,1fr))] xl:grid-cols-[repeat(8,minmax(0,1fr))]" aria-label="Request flow">
            {FLOW.map(({ icon: Icon, title, detail, tone }, i) => (
              <Fragment key={title}>
                <li className={cn("relative flex flex-col rounded-lg border p-3.5", TONE[tone])}>
                  <span className="tabular text-[11px] text-text-3">{i + 1}</span>
                  <Icon className={cn("mt-2 size-5", tone === "signal" ? "text-signal" : tone === "indigo" ? "text-indigo" : "text-text-2")} />
                  <p className="mt-3 text-[13px] font-semibold leading-tight">{title}</p>
                  <p className="mt-1 text-xs leading-snug text-text-2">{detail}</p>
                  {i < FLOW.length - 1 && (
                    <>
                      <ArrowRight className="absolute -right-[13px] top-1/2 z-10 hidden size-4 -translate-y-1/2 rounded-full bg-surface text-text-3 xl:block" aria-hidden />
                      <ArrowDown className="absolute -bottom-[13px] left-1/2 z-10 size-4 -translate-x-1/2 rounded-full bg-surface text-text-3 md:hidden" aria-hidden />
                    </>
                  )}
                </li>
              </Fragment>
            ))}
          </ol>
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_1fr]">
        <Card>
          <CardHeader><div><CardTitle>Machine learning pipeline</CardTitle><CardDescription>From raw data to a deployed model.</CardDescription></div></CardHeader>
          <CardContent>
            <ol className="relative space-y-5 border-l border-line pl-6">
              {ML_PIPELINE.map(([t, d], i) => (
                <li key={t} className="relative">
                  <span className={cn("absolute -left-[31px] top-0.5 grid size-[13px] place-items-center rounded-full border-2 bg-surface", i === ML_PIPELINE.length - 1 ? "border-signal" : "border-indigo")} />
                  <p className="text-[13px] font-semibold">{t}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-text-2">{d}</p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader><div><CardTitle>API endpoints</CardTitle><CardDescription>Interactive documentation is served at /docs.</CardDescription></div></CardHeader>
            <CardContent className="px-0 pb-2">
              <ul className="divide-y divide-line">
                {ENDPOINTS.map(([m, p, d]) => (
                  <li key={m + p} className="grid grid-cols-[60px_1fr] items-baseline gap-2 px-5 py-2 sm:grid-cols-[60px_190px_1fr]">
                    <span className={cn("text-[11px] font-semibold", m === "POST" ? "text-signal" : m === "DELETE" ? "text-bad" : "text-good")}>{m}</span>
                    <code className="font-mono text-[12px] text-text">{p}</code>
                    <span className="col-span-2 text-xs text-text-3 sm:col-span-1">{d}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><div><CardTitle>Reliability rules</CardTitle></div></CardHeader>
            <CardContent>
              <ul className="space-y-2 text-[13px] leading-relaxed text-text-2">
                <li>Checkpoints are loaded once at startup with <code className="font-mono text-xs">strict=True</code>; a shape mismatch is reported, never ignored.</li>
                <li>Missing files or Git LFS pointers make the API return 503 with the reason. There is no mock fallback.</li>
                <li>Class order and vocabulary size are checked against the training config on load.</li>
                <li>An automated test reproduces the notebook's recorded ANN output to six decimal places.</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
