export type FileFormat = "csv" | "tsv" | "xlsx" | "json" | "jsonl";
export type Severity = "high" | "medium" | "low";
export type MaskStrategy = "partial" | "redact" | "hash";
export type TransformOp =
  | "trim_normalize"
  | "drop_empty_rows"
  | "dedupe"
  | "normalize_nulls"
  | "fix_dates"
  | "fix_numbers"
  | "normalize_booleans"
  | "mask_pii"
  | "neutralize_formulas";

export interface SampleChange {
  row: number;
  column: string;
  before: string;
  after: string;
}

export interface ProblemGroup {
  id: string;
  type: string;
  label: string;
  severity: Severity;
  count: number;
  columns: string[];
  description: string;
  suggested_op: TransformOp;
  suggested_params: Record<string, unknown>;
  samples: SampleChange[];
}

export interface TransformStep {
  op: TransformOp;
  params: Record<string, unknown>;
  enabled?: boolean;
}

export interface Recipe {
  id: string;
  name: string;
  description: string;
  steps: TransformStep[];
  builtin?: boolean;
  created_at?: string;
}

export interface TableState {
  filename: string;
  format: FileFormat;
  encoding: string;
  delimiter: string;
  columns: string[];
  rows: string[][];
  sizeBytes: number;
  isSample: boolean;
  warnings: string[];
}

export interface HistoryEntry {
  id: string;
  label: string;
  op: TransformOp;
  params: Record<string, unknown>;
  cellsChanged: number;
  rowsRemoved: number;
  timestamp: string;
  rowsSnapshot: string[][];
  columnsSnapshot: string[];
}

export interface SettingsState {
  theme: "light" | "dark" | "system";
  defaultMaskStrategy: MaskStrategy;
  maskPreviewByDefault: boolean;
  maxPreviewRows: number;
  protectFormulas: boolean;
  customPiiRegex: string;
}
