import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Inbox, RotateCw, Sparkles } from "lucide-react";
import { PageHeader, ErrorState, EmptyState, Stat, SourceTag } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CompareBars, DistributionBars } from "@/components/charts/Charts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { CLASSES, MODEL_LABEL } from "@/lib/types";
import { cap, num, pct, relativeTime } from "@/lib/utils";

function DistCard({ title, live, train, order }: { title: string; live?: Record<string, number>; train?: Record<string, number>; order: string[] }) {
  const liveTotal = live ? Object.values(live).reduce((a, b) => a + b, 0) : 0;
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent>
        <Tabs defaultValue="live">
          <TabsList aria-label={`${title} data source`}>
            <TabsTrigger value="live">Your predictions</TabsTrigger>
            <TabsTrigger value="train">Training dataset</TabsTrigger>
          </TabsList>
          <TabsContent value="live">
            {!live ? <Skeleton className="h-[180px]" /> : liveTotal === 0
              ? <p className="grid h-[180px] place-items-center text-center text-[13px] text-text-3">No predictions yet.</p>
              : <DistributionBars data={live} order={order} height={order.length * 34 + 16} name="Predictions" ariaLabel={`${title} of predictions`} />}
          </TabsContent>
          <TabsContent value="train">
            {!train ? <Skeleton className="h-[180px]" /> : <DistributionBars data={train} order={order} height={order.length * 34 + 16} color="var(--indigo)" ariaLabel={`${title} in the full dataset`} />}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}

export default function Dashboard() {
  const analytics = useApi("analytics", api.analytics);
  const metrics = useApi("metrics", api.metrics, { cache: true });
  const ds = useApi("dataset", api.dataset, { cache: true });
  const a = analytics.data;
  const ann = metrics.data?.models.ann.test_metrics;
  const cnn = metrics.data?.models.textcnn.test_metrics;
  const selected = metrics.data?.selected_model;

  const compareRows = ann && cnn ? [
    { metric: "Priority acc.", ANN: ann.priority_accuracy, TextCNN: cnn.priority_accuracy },
    { metric: "Severity acc.", ANN: ann.severity_accuracy, TextCNN: cnn.severity_accuracy },
    { metric: "Category acc.", ANN: ann.issue_category_accuracy, TextCNN: cnn.issue_category_accuracy },
    { metric: "Mean macro-F1", ANN: ann.mean_macro_f1, TextCNN: cnn.mean_macro_f1 },
  ] : null;

  return (
    <>
      <PageHeader title="Overview" description="Historical results from training sit next to live statistics from the predictions you have made in this browser. Each number is marked with where it comes from."
        actions={<>
          <Button variant="outline" onClick={analytics.reload}><RotateCw /> Refresh</Button>
          <Button variant="accent" asChild><Link to="/app/predict"><Sparkles /> New prediction</Link></Button>
        </>} />

      {analytics.error && <ErrorState className="mb-6" error={analytics.error} onRetry={analytics.reload} />}

      <section aria-labelledby="training-heading">
        <div className="mb-3 flex items-center gap-3"><h2 id="training-heading" className="text-sm font-semibold text-text-2">From training</h2><SourceTag kind="training" /></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Dataset records" value={ds.data ? num(ds.data.rows.raw) : <Skeleton className="h-7 w-24" />} hint={ds.data ? `${ds.data.dataset.unique_repositories} repositories` : undefined} />
          <Stat label="Trained models" value={metrics.data ? Object.keys(metrics.data.models).length : <Skeleton className="h-7 w-10" />} hint="ANN and TextCNN" />
          <Stat label="Selected model" value={selected ? MODEL_LABEL[selected] : <Skeleton className="h-7 w-16" />} hint="Highest validation macro-F1" />
          <Stat label="ANN mean macro-F1" value={ann ? pct(ann.mean_macro_f1) : <Skeleton className="h-7 w-16" />} hint="Held-out test set" />
        </div>
      </section>

      <section aria-labelledby="live-heading" className="mt-8">
        <div className="mb-3 flex items-center gap-3"><h2 id="live-heading" className="text-sm font-semibold text-text-2">From this browser</h2><SourceTag kind="live" /></div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Predictions made" value={a ? num(a.total_predictions) : <Skeleton className="h-7 w-12" />}
            hint={a ? `ANN ${a.by_model.ann} · TextCNN ${a.by_model.textcnn}` : undefined} />
          <Stat label="Avg. inference time" value={a ? (a.avg_inference_ms == null ? "—" : `${a.avg_inference_ms.toFixed(1)} ms`) : <Skeleton className="h-7 w-16" />} hint="Forward pass on CPU" />
          <Stat label="Avg. priority confidence" value={a ? pct(a.avg_confidence.priority) : <Skeleton className="h-7 w-16" />} hint="Mean softmax of predicted class" />
          <Stat label="Avg. category confidence" value={a ? pct(a.avg_confidence.issue_category) : <Skeleton className="h-7 w-16" />} hint="Mean softmax of predicted class" />
        </div>
      </section>

      <div className="mt-8 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader>
            <div><CardTitle>Model performance</CardTitle><CardDescription>Test-set accuracy per task and mean macro-F1.</CardDescription></div>
            <SourceTag kind="training" />
          </CardHeader>
          <CardContent>{compareRows ? <CompareBars rows={compareRows} /> : <Skeleton className="h-[280px]" />}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div><CardTitle>Prediction activity</CardTitle><CardDescription>Predictions per day, last 14 days.</CardDescription></div>
            <SourceTag kind="live" />
          </CardHeader>
          <CardContent>
            {!a ? <Skeleton className="h-[280px]" /> : (
              <div role="img" aria-label={`Predictions per day: ${a.daily.map((d) => `${d.date} ${d.count}`).join(", ")}`}>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={a.daily.map((d) => ({ ...d, day: new Date(d.date + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) }))} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="day" tickLine={false} axisLine={{ stroke: "var(--line)" }} interval="preserveStartEnd" minTickGap={24} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: "var(--surface-2)" }} contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 6, fontSize: 12 }} labelStyle={{ color: "var(--text)" }} itemStyle={{ color: "var(--text-2)" }} />
                    <Bar dataKey="count" name="Predictions" fill="var(--signal)" radius={[4, 4, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <DistCard title="Priority" live={a?.priority} train={ds.data?.label_distribution_full.priority} order={CLASSES.priority} />
        <DistCard title="Severity" live={a?.severity} train={ds.data?.label_distribution_full.severity} order={CLASSES.severity} />
        <DistCard title="Category" live={a?.category} train={ds.data?.label_distribution_full.issue_category} order={CLASSES.issue_category} />
      </div>

      <Card className="mt-4">
        <CardHeader>
          <div><CardTitle>Recent predictions</CardTitle><CardDescription>The latest issues you classified in this browser.</CardDescription></div>
          <Button variant="ghost" size="sm" asChild><Link to="/app/history">View all</Link></Button>
        </CardHeader>
        <CardContent className="px-0 pb-2">
          {!a ? <div className="space-y-2 px-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
            : a.recent.length === 0 ? (
              <EmptyState icon={<Inbox />} title="No predictions yet" description="Classify your first issue in the Prediction Studio. Results will appear here and in the charts above."
                action={<Button variant="accent" asChild><Link to="/app/predict"><Sparkles /> Classify an issue</Link></Button>} />
            ) : (
              <ul className="divide-y divide-line">
                {a.recent.map((p) => (
                  <li key={p.id}>
                    <Link to={`/app/history?open=${p.id}`} className="flex flex-col gap-2 px-5 py-3 transition-colors hover:bg-surface-2 sm:flex-row sm:items-center sm:gap-4">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{p.title}</p>
                        <p className="text-xs text-text-3">{relativeTime(p.created_at)} · {MODEL_LABEL[p.model]} · {p.recommended_team}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="outline">{cap(p.priority)} priority</Badge>
                        <Badge variant="outline">{cap(p.severity)}</Badge>
                        <Badge variant="signal">{cap(p.category)}</Badge>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>
    </>
  );
}
