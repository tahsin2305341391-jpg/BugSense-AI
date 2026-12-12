import type { Analytics, DatasetStats, Health, Metrics, ModelName, ModelsResponse, Page, Prediction, PredictionSummary } from "./types";

/** Base URL of the backend. Empty string = same origin (Vite dev proxy). */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  } catch {
    throw new ApiError(0, "network_error",
      "Can't reach the BugSense API. Check that the backend is running and VITE_API_BASE_URL is correct.");
  }
  if (!res.ok) {
    let body: { error?: { code?: string; message?: string; details?: unknown } } = {};
    try { body = await res.json(); } catch { /* non-JSON error */ }
    throw new ApiError(res.status, body.error?.code ?? "http_error", body.error?.message ?? `Request failed (${res.status})`, body.error?.details);
  }
  return res.json() as Promise<T>;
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
  csvUrl: (q: Omit<HistoryQuery, "page" | "page_size" | "sort" | "order">) => `${API_BASE}/api/export/csv${qs(q)}`,
  resultUrl: (path: string) => `${API_BASE}${path}`,
};
