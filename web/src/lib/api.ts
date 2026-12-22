import type { FileFormat, ProblemGroup, Recipe, TransformStep } from "./types";

export interface ApiMeta {
  name: string;
  version: string;
  supported_formats: FileFormat[];
  max_upload_mb: number;
  max_preview_rows: number;
  storage_mode: string;
  telemetry: boolean;
  processing_statement: string;
  demo_mode: boolean;
}

export interface ApiInspectResponse {
  dataset: {
    filename: string;
    format: FileFormat;
    encoding: string;
    delimiter: string | null;
    row_count: number;
    column_count: number;
    columns: string[];
    size_bytes: number;
    is_sample: boolean;
    warnings: string[];
  };
  problems: ProblemGroup[];
  total_problems: number;
  preview_rows: Record<string, string>[];
  preview_truncated: boolean;
  duration_ms: number;
}

export interface OpenApiSpec {
  info: { title: string; version: string; description?: string };
  paths: Record<string, Record<string, { summary?: string; description?: string; tags?: string[]; parameters?: unknown[]; requestBody?: unknown; responses?: Record<string, unknown> }>>;
}

export async function fetchMeta(): Promise<ApiMeta> {
  const res = await fetch("/api/v1/meta");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchOpenApi(): Promise<OpenApiSpec> {
  const res = await fetch("/openapi.json");
  if (!res.ok) throw new Error(`Could not load /openapi.json (HTTP ${res.status})`);
  return res.json();
}

export async function fetchRecipes(): Promise<Recipe[]> {
  const res = await fetch("/api/v1/recipes");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function createRecipe(payload: { name: string; description: string; steps: TransformStep[] }): Promise<Recipe> {
  const res = await fetch("/api/v1/recipes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export async function deleteRecipe(id: string): Promise<void> {
  const res = await fetch(`/api/v1/recipes/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export async function inspectViaServer(file: File): Promise<ApiInspectResponse> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/v1/inspect", { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Upload failed (HTTP ${res.status})`);
  }
  return res.json();
}

export async function convertViaServer(file: File, outputFormat: FileFormat, protectFormulas: boolean): Promise<Blob> {
  const form = new FormData();
  form.append("file", file);
  form.append("output_format", outputFormat);
  form.append("protect_formulas", String(protectFormulas));
  const res = await fetch("/api/v1/convert", { method: "POST", body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || `Convert failed (HTTP ${res.status})`);
  }
  return res.blob();
}
