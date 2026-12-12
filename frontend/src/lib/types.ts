export type ModelName = "ann" | "textcnn";
export type Task = "priority" | "severity" | "issue_category";

export const CLASSES: Record<Task, string[]> = {
  priority: ["low", "medium", "high"],
  severity: ["minor", "major", "critical"],
  issue_category: ["bug", "feature", "question", "documentation", "other"],
};
export const TASK_LABEL: Record<Task, string> = { priority: "Priority", severity: "Severity", issue_category: "Category" };
export const MODEL_LABEL: Record<ModelName, string> = { ann: "ANN", textcnn: "TextCNN" };

export interface TaskResult { prediction: string; confidence: number; probabilities: Record<string, number> }
export interface TokenInfo {
  total_tokens: number; tokens_used: number; unknown_tokens: number; truncated: boolean; max_len: number;
  sequence?: [string, boolean][];
}
export interface Prediction {
  id: number; created_at: string; title: string; body: string; model: ModelName;
  priority: TaskResult; severity: TaskResult; issue_category: TaskResult;
  recommended_team: string; team_assignment_method: "rule-based"; inference_ms: number; tokens: TokenInfo | null;
}
export interface PredictionSummary {
  id: number; created_at: string; title: string; model: ModelName;
  priority: string; priority_confidence: number; severity: string; severity_confidence: number;
  category: string; category_confidence: number; recommended_team: string; inference_ms: number;
}
export interface Page<T> { items: T[]; total: number; page: number; page_size: number; pages: number }

export interface Health {
  status: "ok" | "degraded" | "unavailable"; time: string; models_loaded: ModelName[];
  model_errors: Record<string, string>; database: string; version: string;
}

export interface TestMetrics {
  priority_accuracy: number; priority_macro_f1: number; severity_accuracy: number; severity_macro_f1: number;
  issue_category_accuracy: number; issue_category_macro_f1: number; mean_macro_f1: number; loss: number;
}
export type HistoryRow = Record<string, number> & { epoch: number };
export interface ModelMetrics {
  display_name: string; full_name: string; summary: string; layers: string[];
  test_metrics: TestMetrics | null; best_validation_mean_macro_f1: number | null;
  history: HistoryRow[] | null;
  confusion_matrices: Record<Task, number[][]> | null;
  classification_report: Record<Task, Record<string, [number, number, number]>> | null;
  images: { training_curves: string; confusion_matrices: Record<Task, string> };
}
export interface Metrics {
  selected_model: ModelName | null; selection_basis: string; evaluation_split: string;
  labels: Record<Task, string[]> | null; confusion_matrix_source: string | null;
  models: Record<ModelName, ModelMetrics>; unavailable: string[];
}
export interface ModelInfo {
  name: ModelName; display_name: string; full_name: string; summary: string; layers: string[];
  loaded: boolean; error: string | null; parameters: number | null; selected: boolean; test_metrics: TestMetrics | null;
}
export interface ModelsResponse { models: ModelInfo[]; selected_model: ModelName; config: Record<string, unknown> | null }

export type Dist = Record<string, number>;
export interface DatasetStats {
  source: string;
  dataset: { name: string; url: string; file_size_mb: number; format: string; columns: string[]; unique_repositories: number };
  rows: { raw: number; clean: number; removed_by_cleaning: number };
  splits: { train: number; validation: number; test: number; method: string; repo_overlap: Record<string, number> };
  label_distribution_full: { priority: Dist; severity: Dist; issue_category: Dist };
  label_distribution_test: { priority: Dist; severity: Dist; issue_category: Dist };
  preprocessing: { max_len: number; vocab_size: number; embedding_dim: number; tokenizer_regex: string; vocab_built_from: string; lowercase: boolean };
  training: Record<string, string | number>;
  model_parameters: Record<ModelName, number>;
}
export interface Analytics {
  source: string; total_predictions: number; by_model: Record<ModelName, number>;
  priority: Dist; severity: Dist; category: Dist; teams: Dist;
  avg_inference_ms: number | null; avg_confidence: Record<Task, number | null>;
  daily: { date: string; count: number }[]; recent: PredictionSummary[];
}
