import { ArrowUpRight, GraduationCap } from "lucide-react";
import { PageHeader } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GithubIcon } from "@/components/brand";
import { LIMITATIONS, PROJECT } from "@/lib/project";

const OBJECTIVES = [
  "Build multi-task deep learning models that predict priority, severity and issue category from issue text alone.",
  "Compare a simple embedding-averaging ANN against a convolutional TextCNN under the same conditions.",
  "Evaluate fairly with a repository-grouped split and macro-F1 on imbalanced classes.",
  "Deploy the trained models behind a usable web application with persistent history and transparent outputs.",
];

const METHODOLOGY = [
  ["Data", "114,073 GitHub issues from 68 repositories; title and body as input."],
  ["Labels", "Dataset priority and severity, normalised; weak category from GitHub labels."],
  ["Split", "Repository-grouped train / validation / test with zero overlap."],
  ["Models", "Multi-task ANN and TextCNN with shared embeddings of size 128 and three softmax heads."],
  ["Training", "Up to 5 epochs, AdamW, class-weighted loss, early stopping on validation mean macro-F1."],
  ["Evaluation", "Accuracy and macro-F1 per task, confusion matrices, classification reports."],
];

const STACK = [
  ["Machine learning", "PyTorch, scikit-learn, pandas, Google Colab"],
  ["Backend", "Python, FastAPI, Pydantic, SQLAlchemy, SQLite, Uvicorn"],
  ["Frontend", "React, TypeScript, Vite, Tailwind CSS, shadcn/ui (Radix), Recharts, Framer Motion, Lucide"],
  ["Testing", "pytest (backend), Vitest and Testing Library (frontend)"],
  ["Deployment", "Docker, Render (API), Vercel (web)"],
];

export default function About() {
  return (
    <>
      <PageHeader title="About the project" description={PROJECT.title}
        actions={<Button variant="outline" asChild><a href={PROJECT.repo} target="_blank" rel="noreferrer"><GithubIcon /> Repository</a></Button>} />

      <div className="grid gap-4 lg:grid-cols-2">
        {PROJECT.team.map((m) => (
          <Card key={m.name}>
            <CardContent className="flex gap-4 pt-5">
              <div className="grid size-12 shrink-0 place-items-center rounded-full bg-indigo-soft text-base font-semibold text-indigo" aria-hidden>
                {m.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
              </div>
              <div className="min-w-0">
                <p className="font-semibold">{m.name}</p>
                {"studentId" in m && m.studentId && <p className="text-xs text-text-3">Student ID {m.studentId}</p>}
                <p className="mt-2 text-[13px] leading-relaxed text-text-2">{m.role}</p>
                <a href={`https://github.com/${m.github}`} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[13px] text-indigo hover:underline">
                  <GithubIcon className="size-3.5" />{m.github}
                </a>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle className="flex items-center gap-2"><GraduationCap className="size-4 text-indigo" />Academic context</CardTitle></div></CardHeader>
          <CardContent className="space-y-3 text-[13px] leading-relaxed text-text-2">
            <p>BugSense AI is the course project for {PROJECT.course.replace(" — university course project", "")}. It applies the deep learning techniques from the course — embeddings, feed-forward and convolutional networks, multi-task learning and imbalanced-class evaluation — to a real software-engineering problem.</p>
            <p>The emphasis is on an honest, reproducible pipeline: every number in the application is traceable to the exported notebook artifacts.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Objectives</CardTitle></div></CardHeader>
          <CardContent>
            <ul className="space-y-2.5">{OBJECTIVES.map((o) => <li key={o} className="flex gap-2.5 text-[13px] leading-relaxed text-text-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-indigo" />{o}</li>)}</ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>Methodology</CardTitle></div></CardHeader>
          <CardContent>
            <dl className="divide-y divide-line">
              {METHODOLOGY.map(([k, v]) => <div key={k} className="grid grid-cols-[96px_1fr] gap-3 py-2.5"><dt className="text-[13px] font-medium">{k}</dt><dd className="text-[13px] leading-relaxed text-text-2">{v}</dd></div>)}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Technologies</CardTitle></div></CardHeader>
          <CardContent>
            <dl className="divide-y divide-line">
              {STACK.map(([k, v]) => <div key={k} className="grid grid-cols-[128px_1fr] gap-3 py-2.5"><dt className="text-[13px] font-medium">{k}</dt><dd className="text-[13px] leading-relaxed text-text-2">{v}</dd></div>)}
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader><div><CardTitle>Limitations</CardTitle><CardDescription>This is a decision-support prototype, not a replacement for human triage.</CardDescription></div></CardHeader>
        <CardContent>
          <ul className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">{LIMITATIONS.map((l) => <li key={l} className="flex gap-2.5 text-[13px] leading-relaxed text-text-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-text-3" />{l}</li>)}</ul>
        </CardContent>
      </Card>

      <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        <a href={PROJECT.repo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-indigo hover:underline">GitHub repository <ArrowUpRight className="size-3.5" /></a>
        <a href={PROJECT.dataset} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-indigo hover:underline">Dataset on Hugging Face <ArrowUpRight className="size-3.5" /></a>
      </div>
    </>
  );
}
