import type { Analytics, DatasetStats, Health, Metrics, ModelName, ModelsResponse, Page, Prediction, PredictionSummary } from "./types";

/** Base URL of the backend. Empty string = same origin (Vite dev proxy). */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

/**
 * Anonymous per-browser id. The backend stores only its SHA-256 hash and uses it to
 * keep each visitor's history, analytics, CSV export and deletions private to them.
 */
const CLIENT_KEY = "bugsense-client-id";
let memoryId: string | null = null;
export function clientId(): string {
  try {
    const existing = localStorage.getItem(CLIENT_KEY);
    if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) return existing;
  } catch { /* storage unavailable: fall back to an in-memory id */ }
  if (!memoryId) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    memoryId = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  try { localStorage.setItem(CLIENT_KEY, memoryId); } catch { /* ignore */ }
  return memoryId;
}

async function send(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", "X-Client-Id": clientId(), ...init?.headers },
    });
  } catch {
    throw new ApiError(0, "network_error",
      "Can't reach the BugSense API. Check that the backend is running and VITE_API_BASE_URL is correct.");
  }
  if (!res.ok) {
    let body: { error?: { code?: string; message?: string; details?: unknown } } = {};
    try { body = await res.json(); } catch { /* non-JSON error */ }
    throw new ApiError(res.status, body.error?.code ?? "http_error", body.error?.message ?? `Request failed (${res.status})`, body.error?.details);
  }
  return res;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  return (await send(path, init)).json() as Promise<T>;
}

export interface HistoryQuery {
  q?: string; category?: string; priority?: string; severity?: string; model?: string;
  sort?: string; order?: "asc" | "desc"; page?: number; page_size?: number;
}

export const qs = (params: object) => {
  const s = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") s.set(k, String(v)); });
  const str = s.toString();
  return str ? `?${str}` : "";
};

export const api = {
  health: () => request<Health>("/api/health"),
  models: () => request<ModelsResponse>("/api/models"),
  metrics: () => request<Metrics>("/api/metrics"),
  dataset: () => request<DatasetStats>("/api/dataset/statistics"),
  analytics: () => request<Analytics>("/api/analytics"),
  predict: (body: { title: string; body: string; model: ModelName }) =>
    request<Prediction>("/api/predict", { method: "POST", body: JSON.stringify(body) }),
  predictions: (q: HistoryQuery) => request<Page<PredictionSummary>>(`/api/predictions${qs(q)}`),
  prediction: (id: number) => request<Prediction>(`/api/predictions/${id}`),
  deletePrediction: (id: number) => request<{ deleted: number }>(`/api/predictions/${id}`, { method: "DELETE" }),
  /** Fetches this browser's predictions as CSV text (needs the X-Client-Id header, so not a plain link). */
  exportCsv: async (q: Omit<HistoryQuery, "page" | "page_size" | "sort" | "order">) => {
    const res = await send(`/api/export/csv${qs(q)}`);
    const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "bugsense-predictions.csv";
    return { text: await res.text(), filename: name };
  },
  resultUrl: (path: string) => `${API_BASE}${path}`,
};
