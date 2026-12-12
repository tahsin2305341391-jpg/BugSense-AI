import { useState } from "react";
import { AlertTriangle, Award, ImageIcon } from "lucide-react";
import { PageHeader, ErrorState } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CompareBars, ConfusionMatrix, HistoryChart } from "@/components/charts/Charts";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { LIMITATIONS } from "@/lib/project";
import type { ModelName, Task } from "@/lib/types";
import { CLASSES, MODEL_LABEL, TASK_LABEL } from "@/lib/types";
import { cap, cn, num, pct } from "@/lib/utils";

const TASKS: Task[] = ["priority", "severity", "issue_category"];

export default function Models() {
  const { data, error, loading, reload } = useApi("metrics", api.metrics, { cache: true });
  const models = useApi("models", api.models, { cache: true });
  const [cmModel, setCmModel] = useState<ModelName>("ann");
  const [image, setImage] = useState<{ src: string; title: string } | null>(null);

  if (error) return (<><PageHeader title="Model comparison" /><ErrorState error={error} onRetry={reload} /></>);
  if (loading || !data) return (
    <><PageHeader title="Model comparison" description="Loading experiment results…" />
      <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      <Skeleton className="mt-4 h-80" /></>
  );

  const ann = data.models.ann.test_metrics!;
  const cnn = data.models.textcnn.test_metrics!;
  const accRows = TASKS.map((t) => ({ metric: TASK_LABEL[t], ANN: ann[`${t}_accuracy`], TextCNN: cnn[`${t}_accuracy`] }));
  const f1Rows = [...TASKS.map((t) => ({ metric: TASK_LABEL[t], ANN: ann[`${t}_macro_f1`], TextCNN: cnn[`${t}_macro_f1`] })),
    { metric: "Mean", ANN: ann.mean_macro_f1, TextCNN: cnn.mean_macro_f1 }];
  const params = Object.fromEntries((models.data?.models ?? []).map((m) => [m.name, m.parameters]));

  return (
    <>
      <PageHeader title="Model comparison"
        description={<>Results on the held-out test set of 23,016 issues from repositories unseen in training. All numbers are read from the exported notebook artifacts.</>} />

      {data.unavailable.length > 0 && (
        <div role="alert" className="mb-6 flex gap-3 rounded-lg border border-warn/40 bg-warn/5 p-4 text-[13px]">
          <AlertTriangle className="size-4 shrink-0 text-warn" />
          <span>Some artifacts are missing on the server, so parts of this page are hidden: {data.unavailable.join(", ")}.</span>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {(["ann", "textcnn"] as ModelName[]).map((name) => {
          const m = data.models[name];
          const t = m.test_metrics!;
          const best = data.selected_model === name;
          return (
            <Card key={name} className={cn(best && "border-indigo/50")}>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">{m.display_name}{best && <Badge variant="indigo"><Award /> Best model</Badge>}</CardTitle>
                  <CardDescription>{m.full_name}{params[name] ? ` · ${num(params[name])} parameters` : ""}</CardDescription>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <p className="text-[13px] leading-relaxed text-text-2">{m.summary}</p>
                <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-4">
                  {[["Priority acc.", t.priority_accuracy], ["Severity acc.", t.severity_accuracy], ["Category acc.", t.issue_category_accuracy], ["Mean macro-F1", t.mean_macro_f1]].map(([k, v]) => (
                    <div key={k as string} className="bg-surface p-3">
                      <dt className="text-[11.5px] text-text-3">{k}</dt>
                      <dd className="tabular mt-1 text-lg font-semibold">{pct(v as number, 2)}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <p className="mb-2 text-[13px] font-medium">Architecture</p>
                  <ol className="space-y-1.5">
                    {m.layers.map((l, i) => (
                      <li key={l} className="flex gap-3 text-[13px] text-text-2">
                        <span className="tabular w-4 shrink-0 text-right text-text-3">{i + 1}</span><span>{l}</span>
                      </li>
                    ))}
                  </ol>
                </div>
                <p className="text-xs text-text-3">Best validation mean macro-F1: <span className="tabular font-medium text-text-2">{pct(m.best_validation_mean_macro_f1, 2)}</span> · Test loss: <span className="tabular font-medium text-text-2">{t.loss.toFixed(3)}</span></p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><div><CardTitle>Accuracy by task</CardTitle><CardDescription>Share of test issues classified correctly.</CardDescription></div></CardHeader>
          <CardContent><CompareBars rows={accRows} /></CardContent>
        </Card>
        <Card>
          <CardHeader><div><CardTitle>Macro-F1 by task</CardTitle><CardDescription>Averages F1 across classes equally, so rare classes count as much as common ones.</CardDescription></div></CardHeader>
          <CardContent><CompareBars rows={f1Rows} /></CardContent>
        </Card>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-text-3">
        {data.selection_basis}. The ANN wins on every metric. Its 60.5% priority accuracy sits below the 89.7% a model would score by always predicting “low” on this test set, which is why macro-F1 is the fairer comparison.
      </p>

      <Card className="mt-4">
        <CardHeader><div><CardTitle>Training and validation curves</CardTitle><CardDescription>Both models stopped early after 3 of 5 epochs (patience 2). The checkpoint with the best validation mean macro-F1 — epoch 1 for both — was kept.</CardDescription></div></CardHeader>
        <CardContent>
          <Tabs defaultValue="ann">
            <TabsList aria-label="Model for curves"><TabsTrigger value="ann">ANN</TabsTrigger><TabsTrigger value="textcnn">TextCNN</TabsTrigger></TabsList>
            {(["ann", "textcnn"] as ModelName[]).map((name) => {
              const h = data.models[name].history;
              return (
                <TabsContent key={name} value={name}>
                  {!h ? <p className="text-[13px] text-text-3">Training history not available.</p> : (
                    <>
                      <div className="grid gap-6 lg:grid-cols-2">
                        <div><p className="mb-2 text-[13px] font-medium">Loss</p><HistoryChart history={h} metric="loss" label={`${MODEL_LABEL[name]} loss`} percent={false} /></div>
                        <div><p className="mb-2 text-[13px] font-medium">Mean macro-F1</p><HistoryChart history={h} metric="mean_macro_f1" label={`${MODEL_LABEL[name]} mean macro-F1`} /></div>
                        <div><p className="mb-2 text-[13px] font-medium">Priority accuracy</p><HistoryChart history={h} metric="priority_accuracy" label={`${MODEL_LABEL[name]} priority accuracy`} /></div>
                        <div><p className="mb-2 text-[13px] font-medium">Category accuracy</p><HistoryChart history={h} metric="issue_category_accuracy" label={`${MODEL_LABEL[name]} category accuracy`} /></div>
                      </div>
                      <Button variant="link" className="mt-3" onClick={() => setImage({ src: api.resultUrl(data.models[name].images.training_curves), title: `${MODEL_LABEL[name]} training curves (notebook figure)` })}>
                        <ImageIcon /> View original notebook figure
                      </Button>
                    </>
                  )}
                </TabsContent>
              );
            })}
          </Tabs>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardHeader>
          <div><CardTitle>Confusion matrices</CardTitle><CardDescription>Test set, n = 23,016.</CardDescription></div>
          <Tabs value={cmModel} onValueChange={(v) => setCmModel(v as ModelName)}>
            <TabsList aria-label="Model for confusion matrices"><TabsTrigger value="ann">ANN</TabsTrigger><TabsTrigger value="textcnn">TextCNN</TabsTrigger></TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {data.models[cmModel].confusion_matrices ? (
            <div className="grid gap-8 lg:grid-cols-2 2xl:grid-cols-3">
              {TASKS.map((t) => (
                <div key={t}>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[13px] font-medium">{TASK_LABEL[t]}</p>
                    <button className="text-xs text-text-3 hover:text-text" onClick={() => setImage({ src: api.resultUrl(data.models[cmModel].images.confusion_matrices[t]), title: `${MODEL_LABEL[cmModel]} ${TASK_LABEL[t]} (notebook figure)` })}>Original figure</button>
                  </div>
                  <ConfusionMatrix matrix={data.models[cmModel].confusion_matrices![t]} labels={CLASSES[t]} title={`${MODEL_LABEL[cmModel]} ${TASK_LABEL[t]}`} />
                </div>
              ))}
            </div>
          ) : <p className="text-[13px] text-text-3">Confusion matrices not available.</p>}
          {data.confusion_matrix_source && <p className="mt-4 text-[11px] leading-relaxed text-text-3">{data.confusion_matrix_source}</p>}
        </CardContent>
      </Card>

      {data.models[cmModel].classification_report && (
        <Card className="mt-4">
          <CardHeader><div><CardTitle>Per-class precision, recall and F1 — {MODEL_LABEL[cmModel]}</CardTitle><CardDescription>From the notebook's classification report (two decimals, as printed).</CardDescription></div></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-[13px]">
              <thead><tr className="border-b border-line text-left text-text-3">
                <th className="py-2 font-medium">Task</th><th className="py-2 font-medium">Class</th>
                <th className="py-2 text-right font-medium">Precision</th><th className="py-2 text-right font-medium">Recall</th><th className="py-2 text-right font-medium">F1</th>
              </tr></thead>
              <tbody>
                {TASKS.flatMap((t) => CLASSES[t].map((c, i) => {
                  const [p, r, f] = data.models[cmModel].classification_report![t][c];
                  return (
                    <tr key={`${t}${c}`} className={cn("border-b border-line/60", i === 0 && "border-t border-line")}>
                      <td className="py-1.5 text-text-2">{i === 0 ? TASK_LABEL[t] : ""}</td>
                      <td className="py-1.5">{cap(c)}</td>
                      <td className="tabular py-1.5 text-right">{p.toFixed(2)}</td>
                      <td className="tabular py-1.5 text-right">{r.toFixed(2)}</td>
                      <td className={cn("tabular py-1.5 text-right font-medium", f < 0.15 && "text-bad")}>{f.toFixed(2)}</td>
                    </tr>
                  );
                }))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <Card className="mt-4">
        <CardHeader><div><CardTitle>Limitations</CardTitle><CardDescription>Read these before drawing conclusions from the numbers above.</CardDescription></div></CardHeader>
        <CardContent>
          <ul className="space-y-2.5">
            {LIMITATIONS.map((l) => <li key={l} className="flex gap-2.5 text-[13px] leading-relaxed text-text-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-text-3" />{l}</li>)}
            <li className="flex gap-2.5 text-[13px] leading-relaxed text-text-2"><span className="mt-2 size-1 shrink-0 rounded-full bg-text-3" />Validation scores fell after the first epoch for both models, a sign of overfitting to the training repositories. More regularisation, pretrained embeddings or a transformer encoder are natural next steps.</li>
          </ul>
        </CardContent>
      </Card>

      <Dialog open={!!image} onOpenChange={(o) => !o && setImage(null)}>
        {image && <DialogContent title={image.title} className="max-w-3xl"><img src={image.src} alt={image.title} className="w-full rounded-md bg-white" /></DialogContent>}
      </Dialog>
    </>
  );
}
