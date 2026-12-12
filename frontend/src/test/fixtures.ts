import type { Prediction } from "@/lib/types";

/** Shape of a real /api/predict response (values from the notebook's recorded ANN output). */
export const prediction: Prediction = {
  id: 42,
  created_at: "2026-12-12T01:30:00Z",
  title: "Application crashes after clicking the login button",
  body: "The app closes every time I submit valid login credentials.",
  model: "ann",
  priority: { prediction: "low", confidence: 0.6814, probabilities: { low: 0.6814, medium: 0.2616, high: 0.057 } },
  severity: { prediction: "critical", confidence: 0.9908, probabilities: { minor: 0.0049, major: 0.0043, critical: 0.9908 } },
  issue_category: { prediction: "bug", confidence: 0.9733, probabilities: { bug: 0.9733, feature: 0.0013, question: 0.0071, documentation: 0.004, other: 0.0143 } },
  recommended_team: "Frontend Engineering + QA",
  team_assignment_method: "rule-based",
  inference_ms: 1.45,
  tokens: { total_tokens: 3, tokens_used: 3, unknown_tokens: 1, truncated: false, max_len: 160, sequence: [["application", true], ["crashes", true], ["zzqx", false]] },
};

export function mockFetch(routes: Record<string, (init?: RequestInit) => { status?: number; body: unknown }>) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    const key = `${init?.method ?? "GET"} ${path}`;
    const handler = routes[key];
    if (!handler) return new Response(JSON.stringify({ error: { code: "not_found", message: `No mock for ${key}` } }), { status: 404 });
    const { status = 200, body } = handler(init);
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}
