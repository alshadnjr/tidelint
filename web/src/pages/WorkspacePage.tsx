import {
  ArrowCounterClockwise,
  ArrowClockwise,
  CheckCircle,
  ClockCounterClockwise,
  DownloadSimple,
  Eye,
  EyeSlash,
  FloppyDisk,
  MagnifyingGlass,
  Play,
  UploadSimple,
  Warning,
  WarningCircle,
} from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ExportDialog, RecipeDialog } from "../components/Dialogs";
import { SeverityBadge, StatusBadge } from "../components/StatusBadge";
import { VirtualDataGrid } from "../components/VirtualDataGrid";
import { convertViaServer, inspectViaServer } from "../lib/api";
import { SAMPLE_DATASET, serializeTable } from "../lib/engine";
import type {
  FileFormat,
  HistoryEntry,
  MaskStrategy,
  ProblemGroup,
  SettingsState,
  Severity,
  TableState,
  TransformStep,
} from "../lib/types";

interface WorkerPayload {
  id: number;
  ok: boolean;
  error?: string;
  result?: Record<string, unknown>;
}

const ACCEPTED = [".csv", ".tsv", ".xlsx", ".json", ".jsonl", ".ndjson"];

function formatFromName(name: string): FileFormat | null {
  const low = name.toLowerCase();
  if (low.endsWith(".csv")) return "csv";
  if (low.endsWith(".tsv")) return "tsv";
  if (low.endsWith(".xlsx")) return "xlsx";
  if (low.endsWith(".jsonl") || low.endsWith(".ndjson")) return "jsonl";
  if (low.endsWith(".json")) return "json";
  return null;
}

export function WorkspacePage({
  table,
  setTable,
  originalRows,
  setOriginalRows,
  problems,
  setProblems,
  history,
  setHistory,
  redoStack,
  setRedoStack,
  sourceFile,
  setSourceFile,
  settings,
  onSaveRecipe,
  loadSampleSignal,
  pendingRecipe,
  onConsumedPendingRecipe,
  openExportSignal,
  openRecipeSignal,
}: {
  table: TableState | null;
  setTable: (t: TableState | null) => void;
  originalRows: string[][] | null;
  setOriginalRows: (r: string[][] | null) => void;
  problems: ProblemGroup[];
  setProblems: (p: ProblemGroup[]) => void;
  history: HistoryEntry[];
  setHistory: React.Dispatch<React.SetStateAction<HistoryEntry[]>>;
  redoStack: HistoryEntry[];
  setRedoStack: React.Dispatch<React.SetStateAction<HistoryEntry[]>>;
  sourceFile: File | null;
  setSourceFile: (f: File | null) => void;
  settings: SettingsState;
  onSaveRecipe: (name: string, description: string, steps: TransformStep[]) => Promise<void>;
  loadSampleSignal: number;
  pendingRecipe: TransformStep[] | null;
  onConsumedPendingRecipe: () => void;
  openExportSignal: number;
  openRecipeSignal: number;
}) {
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const pendingRef = useRef<Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loadingMsg, setLoadingMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);

  const [selectedProblemId, setSelectedProblemId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<Severity | "all">("all");
  const [problemSearch, setProblemSearch] = useState("");
  const [gridSearch, setGridSearch] = useState("");
  const [showBefore, setShowBefore] = useState(false);
  const [changedOnly, setChangedOnly] = useState(false);
  const [maskPii, setMaskPii] = useState(settings.maskPreviewByDefault);
  const [maskStrategy, setMaskStrategy] = useState<MaskStrategy>(settings.defaultMaskStrategy);
  const [dayFirst, setDayFirst] = useState(false);
  const [activeRow, setActiveRow] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [mobileTab, setMobileTab] = useState<"problems" | "data" | "fix">("data");
  const [exportOpen, setExportOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [lastDurationMs, setLastDurationMs] = useState<number | null>(null);

  useEffect(() => {
    const w = new Worker(new URL("../workers/dataWorker.ts", import.meta.url), { type: "module" });
    w.onmessage = (e: MessageEvent<WorkerPayload>) => {
      const handler = pendingRef.current.get(e.data.id);
      if (!handler) return;
      pendingRef.current.delete(e.data.id);
      if (e.data.ok && e.data.result) handler.resolve(e.data.result);
      else handler.reject(new Error(e.data.error || "Worker error"));
    };
    workerRef.current = w;
    return () => {
      w.terminate();
      workerRef.current = null;
    };
  }, []);

  const callWorker = (payload: Record<string, unknown>) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const w = workerRef.current;
      if (!w) {
        reject(new Error("Web Worker is not ready."));
        return;
      }
      const id = ++reqIdRef.current;
      pendingRef.current.set(id, { resolve, reject });
      w.postMessage({ ...payload, id });
    });

  useEffect(() => {
    setMaskPii(settings.maskPreviewByDefault);
  }, [settings.maskPreviewByDefault]);

  useEffect(() => {
    if (openExportSignal > 0 && table) setExportOpen(true);
  }, [openExportSignal, table]);

  useEffect(() => {
    if (openRecipeSignal > 0 && table) setRecipeOpen(true);
  }, [openRecipeSignal, table]);

  const loadSample = async () => {
    setErrorMsg("");
    setSuccessMsg("");
    setLoadingMsg("Analyzing synthetic sample file in Web Worker...");
    try {
      const res = await callWorker({
        type: "detect",
        columns: SAMPLE_DATASET.columns,
        rows: SAMPLE_DATASET.rows,
        customPiiRegex: settings.customPiiRegex || undefined,
      });
      const probs = res.problems as ProblemGroup[];
      setTable({ ...SAMPLE_DATASET, rows: SAMPLE_DATASET.rows.map((r) => [...r]) });
      setOriginalRows(SAMPLE_DATASET.rows.map((r) => [...r]));
      setProblems(probs);
      setHistory([]);
      setRedoStack([]);
      setSourceFile(null);
      setSelectedProblemId(probs[0]?.id ?? null);
      setShowBefore(false);
      setChangedOnly(false);
      setActiveRow(0);
      setLastDurationMs(Number(res.durationMs ?? 0));
      setMobileTab("problems");
      setSuccessMsg(`Loaded sample file (${SAMPLE_DATASET.rows.length} rows, ${probs.length} problem groups).`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Failed to load sample");
    } finally {
      setLoadingMsg("");
    }
  };

  useEffect(() => {
    if (loadSampleSignal > 0) void loadSample();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSampleSignal]);

  const handleFile = async (file: File) => {
    setErrorMsg("");
    setSuccessMsg("");
    const ext = formatFromName(file.name);
    if (!ext) {
      setErrorMsg(`Unsupported file type. Accepted extensions: ${ACCEPTED.join(", ")}.`);
      return;
    }
    if (file.size === 0) {
      setErrorMsg("The selected file is empty (0 bytes).");
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setErrorMsg("File exceeds the 100 MB limit.");
      return;
    }
    setLoadingMsg(ext === "xlsx" ? "Parsing Excel workbook on server (never stored)..." : `Parsing ${file.name} in Web Worker...`);
    try {
      if (ext === "xlsx") {
        const res = await inspectViaServer(file);
        const rows = res.preview_rows.map((obj) => res.dataset.columns.map((c) => obj[c] ?? ""));
        setTable({
          filename: res.dataset.filename,
          format: "xlsx",
          encoding: res.dataset.encoding,
          delimiter: ",",
          columns: res.dataset.columns,
          rows,
          sizeBytes: file.size,
          isSample: false,
          warnings: res.preview_truncated
            ? [...res.dataset.warnings, `Showing first ${rows.length} of ${res.dataset.row_count.toLocaleString()} rows in browser preview.`]
            : res.dataset.warnings,
        });
        setOriginalRows(rows.map((r) => [...r]));
        setProblems(res.problems);
        setSelectedProblemId(res.problems[0]?.id ?? null);
        setLastDurationMs(Math.round(res.duration_ms));
        setSourceFile(file);
      } else {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        // Quick binary check
        let nulls = 0;
        for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
          if (bytes[i] === 0) nulls++;
        }
        if (nulls > 0) {
          throw new Error("Binary content detected where text was expected. Please upload a valid CSV, TSV, JSON, or .xlsx file.");
        }
        let text: string;
        let encoding = "utf-8";
        try {
          text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        } catch {
          text = new TextDecoder("windows-1252").decode(bytes);
          encoding = "windows-1252";
        }
        if (!text.trim()) throw new Error("The selected file contains only whitespace.");

        const res = await callWorker({
          type: "parse",
          text,
          format: ext,
          customPiiRegex: settings.customPiiRegex || undefined,
        });
        const columns = res.columns as string[];
        const rows = res.rows as string[][];
        const warnings = (res.warnings as string[]) || [];
        if (encoding !== "utf-8") warnings.push(`Decoded with fallback encoding '${encoding}'.`);
        const probs = res.problems as ProblemGroup[];
        setTable({
          filename: file.name,
          format: ext,
          encoding,
          delimiter: String(res.delimiter || ","),
          columns,
          rows,
          sizeBytes: file.size,
          isSample: false,
          warnings,
        });
        setOriginalRows(rows.map((r) => [...r]));
        setProblems(probs);
        setSelectedProblemId(probs[0]?.id ?? null);
        setLastDurationMs(Number(res.durationMs ?? 0));
        setSourceFile(file);
      }
      setHistory([]);
      setRedoStack([]);
      setShowBefore(false);
      setChangedOnly(false);
      setActiveRow(0);
      setMobileTab("problems");
      setSuccessMsg(`Loaded ${file.name}.`);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Could not read this file.");
    } finally {
      setLoadingMsg("");
    }
  };

  const applyProblemFix = async (problem: ProblemGroup) => {
    if (!table) return;
    setErrorMsg("");
    setLoadingMsg(`Applying ${problem.label}...`);
    const params: Record<string, unknown> = { ...problem.suggested_params };
    if (problem.suggested_op === "mask_pii") {
      params.strategy = maskStrategy;
      if (settings.customPiiRegex) params.custom_regex = settings.customPiiRegex;
    }
    if (problem.suggested_op === "fix_dates") params.dayfirst = dayFirst;

    try {
      const prevRows = table.rows;
      const res = await callWorker({
        type: "apply",
        columns: table.columns,
        rows: prevRows,
        op: problem.suggested_op,
        params,
        customPiiRegex: settings.customPiiRegex || undefined,
      });
      const nextRows = res.rows as string[][];
      const cellsChanged = Number(res.cellsChanged ?? 0);
      const rowsRemoved = Number(res.rowsRemoved ?? 0);
      const nextProblems = res.problems as ProblemGroup[];

      setHistory((h) => [
        ...h,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          label: problem.label,
          op: problem.suggested_op,
          params,
          cellsChanged,
          rowsRemoved,
          timestamp: new Date().toISOString(),
          rowsSnapshot: prevRows,
          columnsSnapshot: table.columns,
        },
      ]);
      setRedoStack([]);
      setTable({ ...table, rows: nextRows });
      setProblems(nextProblems);
      setSelectedProblemId(nextProblems[0]?.id ?? null);
      setLastDurationMs(Number(res.durationMs ?? 0));
      setSuccessMsg(
        `Applied ${problem.label}: ${cellsChanged.toLocaleString()} cell(s) changed, ${rowsRemoved.toLocaleString()} row(s) removed (${res.durationMs} ms).`,
      );
      if (problem.suggested_op === "mask_pii") setMaskPii(false);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : "Transform failed.");
    } finally {
      setLoadingMsg("");
    }
  };

  useEffect(() => {
    if (!pendingRecipe || !table) return;
    const run = async () => {
      let curRows = table.rows;
      const added: HistoryEntry[] = [];
      let curProblems = problems;
      setLoadingMsg("Running recipe steps...");
      try {
        for (const step of pendingRecipe) {
          if (step.enabled === false) continue;
          const res = await callWorker({
            type: "apply",
            columns: table.columns,
            rows: curRows,
            op: step.op,
            params: step.params || {},
            customPiiRegex: settings.customPiiRegex || undefined,
          });
          added.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            label: `Recipe: ${step.op}`,
            op: step.op,
            params: step.params || {},
            cellsChanged: Number(res.cellsChanged ?? 0),
            rowsRemoved: Number(res.rowsRemoved ?? 0),
            timestamp: new Date().toISOString(),
            rowsSnapshot: curRows,
            columnsSnapshot: table.columns,
          });
          curRows = res.rows as string[][];
          curProblems = res.problems as ProblemGroup[];
        }
        setHistory((h) => [...h, ...added]);
        setRedoStack([]);
        setTable({ ...table, rows: curRows });
        setProblems(curProblems);
        setSelectedProblemId(curProblems[0]?.id ?? null);
        setSuccessMsg(`Applied ${added.length} recipe step(s).`);
      } catch (e) {
        setErrorMsg(e instanceof Error ? e.message : "Recipe failed");
      } finally {
        setLoadingMsg("");
        onConsumedPendingRecipe();
      }
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingRecipe]);

  const undo = async () => {
    if (!table || history.length === 0) return;
    const last = history[history.length - 1];
    const currentSnapshot: HistoryEntry = {
      ...last,
      rowsSnapshot: table.rows,
      columnsSnapshot: table.columns,
    };
    const res = await callWorker({
      type: "detect",
      columns: last.columnsSnapshot,
      rows: last.rowsSnapshot,
      customPiiRegex: settings.customPiiRegex || undefined,
    });
    setRedoStack((r) => [...r, currentSnapshot]);
    setHistory((h) => h.slice(0, -1));
    setTable({ ...table, columns: last.columnsSnapshot, rows: last.rowsSnapshot });
    setProblems(res.problems as ProblemGroup[]);
    setSuccessMsg(`Undid: ${last.label}.`);
  };

  const redo = async () => {
    if (!table || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    const currentSnapshot: HistoryEntry = {
      ...next,
      rowsSnapshot: table.rows,
      columnsSnapshot: table.columns,
    };
    const res = await callWorker({
      type: "detect",
      columns: next.columnsSnapshot,
      rows: next.rowsSnapshot,
      customPiiRegex: settings.customPiiRegex || undefined,
    });
    setHistory((h) => [...h, currentSnapshot]);
    setRedoStack((r) => r.slice(0, -1));
    setTable({ ...table, columns: next.columnsSnapshot, rows: next.rowsSnapshot });
    setProblems(res.problems as ProblemGroup[]);
    setSuccessMsg(`Redid: ${next.label}.`);
  };

  // Keyboard navigation: j/k rows, Cmd/Ctrl+Z undo, Cmd/Ctrl+Shift+Z redo
  useEffect(() => {
    if (!table) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) void redo();
        else void undo();
        return;
      }
      if (inInput) return;
      if (e.key === "j") setActiveRow((r) => Math.min(r + 1, Math.max(0, table.rows.length - 1)));
      if (e.key === "k") setActiveRow((r) => Math.max(r - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleExport = async (format: FileFormat, delimiter: string, _encoding: string, protectFormulas: boolean) => {
    if (!table) return;
    if (format === "xlsx") {
      if (!sourceFile) throw new Error("Upload a file to export as .xlsx via the server.");
      const blob = await convertViaServer(sourceFile, "xlsx", protectFormulas);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${table.filename.replace(/\.[^.]+$/, "")}_cleaned.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const { content, mime, ext } = serializeTable(table.columns, table.rows, format, { delimiter, protectFormulas });
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${table.filename.replace(/\.[^.]+$/, "")}_cleaned.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    setSuccessMsg(`Downloaded ${a.download}.`);
  };

  const filteredProblems = useMemo(() => {
    const q = problemSearch.trim().toLowerCase();
    return problems.filter((p) => {
      if (severityFilter !== "all" && p.severity !== severityFilter) return false;
      if (q && !p.label.toLowerCase().includes(q) && !p.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [problems, severityFilter, problemSearch]);

  const activeProblem = problems.find((p) => p.id === selectedProblemId) ?? filteredProblems[0] ?? null;
  const totalCellsChanged = history.reduce((acc, h) => acc + h.cellsChanged, 0);
  const totalRowsRemoved = history.reduce((acc, h) => acc + h.rowsRemoved, 0);
  const sevCounts = useMemo(
    () => ({
      all: problems.length,
      high: problems.filter((p) => p.severity === "high").length,
      medium: problems.filter((p) => p.severity === "medium").length,
      low: problems.filter((p) => p.severity === "low").length,
    }),
    [problems],
  );

  // Start screen when no file is loaded
  if (!table) {
    return (
      <div>
        <section className="tl-band w-full" style={{ borderBottom: "1px solid var(--text-on-brand)" }}>
          <div className="mx-auto max-w-2xl px-4 py-8 md:py-10 text-center space-y-2">
            <h1 className="text-[28px] font-bold tracking-tight" style={{ color: "var(--text-on-brand)" }}>Open a file to clean</h1>
            <p className="text-sm" style={{ color: "var(--text-on-brand)" }}>
              CSV, TSV, and JSON preview locally in your browser via a Web Worker. Excel (.xlsx) is processed on this server, never stored.
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-2xl px-4 py-10 md:py-14 space-y-6">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            className="tl-card flex flex-col items-center justify-center p-10 text-center cursor-pointer"
            style={{
              minHeight: 240,
              borderStyle: "dashed",
              borderWidth: 1,
              borderColor: isDragOver ? "var(--brand-ink)" : "var(--border-control)",
              backgroundColor: isDragOver ? "var(--bg-subtle)" : "var(--bg-surface)",
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInputRef.current?.click(); } }}
          >
            <UploadSimple size={32} style={{ color: "var(--brand-ink)" }} aria-hidden="true" />
            <p className="mt-3 text-base font-medium">Drop a CSV, TSV, Excel (.xlsx), or JSON file</p>
            <p className="mt-1 text-xs font-mono" style={{ color: "var(--text-muted)" }}>
              Up to 100 MB · Accepted: .csv .tsv .xlsx .json .jsonl
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED.join(",")}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = "";
              }}
            />
          </div>

          <div className="flex justify-center">
            <button type="button" onClick={() => void loadSample()} className="tl-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm cursor-pointer">
              <Play size={15} weight="bold" aria-hidden="true" />
              <span>Try a sample file (synthetic data)</span>
            </button>
          </div>

          {loadingMsg && (
            <div className="tl-card p-4 space-y-2" role="status" aria-live="polite">
              <div className="text-sm font-medium">{loadingMsg}</div>
              <div className="tl-progress-bar" />
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 text-sm" role="alert" style={{ backgroundColor: "var(--err-bg)", color: "var(--err-fg)", border: "1px solid var(--err-bd)", borderRadius: 4 }}>
              <WarningCircle size={18} className="shrink-0 mt-0.5" weight="bold" aria-hidden="true" />
              <div>{errorMsg}</div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col" style={{ minHeight: "calc(100vh - 56px)" }}>
      {/* Workspace Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-3 md:px-4 py-2"
        style={{ backgroundColor: "var(--bg-surface)", borderBottom: "1px solid var(--border)" }}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="font-mono text-xs md:text-sm font-medium truncate max-w-[200px]">{table.filename}</span>
          {table.isSample && <StatusBadge tone="info" label="Sample data" />}
          <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
            {table.rows.length.toLocaleString()} rows · {table.columns.length} cols
            {lastDurationMs !== null ? ` · ${lastDurationMs}ms` : ""}
          </span>
          <button
            type="button"
            onClick={() => { setTable(null); setOriginalRows(null); setProblems([]); setHistory([]); setRedoStack([]); setSourceFile(null); setSuccessMsg(""); }}
            className="text-xs font-medium px-2 py-1 cursor-pointer"
            style={{ color: "var(--brand-ink)", border: "1px solid var(--border-control)", backgroundColor: "var(--bg-surface)", borderRadius: 2 }}
          >
            New file
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setMaskPii((m) => !m)} aria-pressed={maskPii} className="tl-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer">
            {maskPii ? <EyeSlash size={13} /> : <Eye size={13} />}
            <span>{maskPii ? "PII masked" : "PII shown"}</span>
          </button>
          <button type="button" onClick={() => setShowBefore((b) => !b)} aria-pressed={showBefore} disabled={!originalRows || history.length === 0} className="tl-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer disabled:opacity-50">
            {showBefore ? "Viewing: Before" : "Viewing: After"}
          </button>
          <button type="button" onClick={() => setChangedOnly((c) => !c)} aria-pressed={changedOnly} disabled={!originalRows || history.length === 0} className="tl-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer disabled:opacity-50">
            Changed only
          </button>
          <button type="button" onClick={() => void undo()} disabled={history.length === 0} aria-label="Undo last fix" className="tl-btn-secondary inline-flex items-center justify-center h-8 w-8 cursor-pointer disabled:opacity-40">
            <ArrowCounterClockwise size={14} />
          </button>
          <button type="button" onClick={() => void redo()} disabled={redoStack.length === 0} aria-label="Redo fix" className="tl-btn-secondary inline-flex items-center justify-center h-8 w-8 cursor-pointer disabled:opacity-40">
            <ArrowClockwise size={14} />
          </button>
          <button type="button" onClick={() => setShowHistory((s) => !s)} className="tl-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer" aria-expanded={showHistory}>
            <ClockCounterClockwise size={13} />
            <span className="font-mono">{history.length}</span>
          </button>
          <button type="button" onClick={() => setRecipeOpen(true)} disabled={history.length === 0} aria-label="Save as recipe" className="tl-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer disabled:opacity-40">
            <FloppyDisk size={13} />
            <span className="hidden sm:inline">Recipe</span>
          </button>
          <button type="button" onClick={() => setExportOpen(true)} className="tl-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer">
            <DownloadSimple size={13} weight="bold" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Banners (status / partial warnings / errors / loading / history) */}
      {(loadingMsg || errorMsg || successMsg || table.warnings.length > 0) && (
        <div className="px-3 md:px-4 pt-2 space-y-1.5">
          {loadingMsg && (
            <div className="tl-card px-3 py-2 text-xs space-y-1" role="status">
              <div>{loadingMsg}</div>
              <div className="tl-progress-bar" />
            </div>
          )}
          {errorMsg && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs" role="alert" style={{ backgroundColor: "var(--err-bg)", color: "var(--err-fg)", border: "1px solid var(--err-bd)", borderRadius: 2 }}>
              <WarningCircle size={14} weight="bold" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 px-3 py-2 text-xs" role="status" style={{ backgroundColor: "var(--ok-bg)", color: "var(--ok-fg)", border: "1px solid var(--ok-bd)", borderRadius: 2 }}>
              <CheckCircle size={14} weight="bold" />
              <span>{successMsg}</span>
            </div>
          )}
          {table.warnings.length > 0 && (
            <div className="flex items-start gap-2 px-3 py-2 text-xs" style={{ backgroundColor: "var(--warn-bg)", color: "var(--warn-fg)", border: "1px solid var(--warn-bd)", borderRadius: 2 }}>
              <Warning size={14} weight="bold" className="shrink-0 mt-0.5" />
              <span>{table.warnings.join(" ")}</span>
            </div>
          )}
        </div>
      )}

      {showHistory && (
        <div className="mx-3 md:mx-4 mt-2 tl-card overflow-hidden text-xs">
          <div className="tl-pane-header px-3 py-2 font-semibold">Change history ({history.length} step{history.length === 1 ? "" : "s"})</div>
          <div className="p-3 space-y-1.5">
            {history.length === 0 ? (
              <p style={{ color: "var(--text-muted)" }}>No transforms applied yet.</p>
            ) : (
              <ul className="space-y-1">
                {history.map((h, i) => (
                  <li key={h.id} className="flex items-center justify-between font-mono">
                    <span>{i + 1}. {h.label} ({h.op})</span>
                    <span style={{ color: "var(--text-muted)" }}>{h.cellsChanged} cells · -{h.rowsRemoved} rows</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Mobile tab switcher */}
      <div className="lg:hidden flex gap-1 px-3 pt-2" role="tablist" aria-label="Workspace panes">
        {(["problems", "data", "fix"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={mobileTab === t}
            onClick={() => setMobileTab(t)}
            className="flex-1 py-2 text-xs font-medium capitalize cursor-pointer"
            style={{
              backgroundColor: mobileTab === t ? "var(--brand-soft)" : "var(--bg-surface)",
              color: mobileTab === t ? "var(--text-on-brand)" : "var(--text-muted)",
              border: `1px solid ${mobileTab === t ? "var(--text-on-brand)" : "var(--border)"}`,
              borderBottom: mobileTab === t ? "2px solid var(--text-on-brand)" : "1px solid var(--border)",
              borderRadius: 4,
            }}
          >
            {t === "problems" ? `Problems (${problems.length})` : t === "data" ? "Data" : "Fix"}
          </button>
        ))}
      </div>

      {/* Three-pane workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr_320px] gap-0 mt-2 lg:mt-0">
        {/* Left: Faceted problems rail */}
        <aside
          className={`${mobileTab === "problems" ? "block" : "hidden"} lg:block overflow-y-auto`}
          style={{ backgroundColor: "var(--bg-surface)", borderRight: "1px solid var(--border)", borderTop: "1px solid var(--border)" }}
          aria-label="Detected problems"
        >
          <div className="tl-pane-header flex items-center justify-between px-3 py-2.5">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text)" }}>
              Problems ({problems.length})
            </h2>
            {(severityFilter !== "all" || problemSearch) && (
              <button
                type="button"
                onClick={() => { setSeverityFilter("all"); setProblemSearch(""); }}
                className="text-xs font-medium px-2 py-0.5 cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)", color: "var(--brand-ink)", border: "1px solid var(--border-control)", borderRadius: 2 }}
              >
                Reset
              </button>
            )}
          </div>

          <div className="p-3 space-y-3">
            <input
              type="search"
              value={problemSearch}
              onChange={(e) => setProblemSearch(e.target.value)}
              placeholder="Filter problems..."
              aria-label="Filter problems"
              className="tl-input w-full text-xs"
            />

            <div className="flex flex-wrap gap-1" role="group" aria-label="Severity filter">
              {(["all", "high", "medium", "low"] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  aria-pressed={severityFilter === sev}
                  className="px-2 py-1 text-xs font-mono font-medium capitalize cursor-pointer"
                  style={{
                    backgroundColor: severityFilter === sev ? "var(--brand-soft)" : "var(--bg-page)",
                    color: severityFilter === sev ? "var(--text-on-brand)" : "var(--text-muted)",
                    border: `1px solid ${severityFilter === sev ? "var(--text-on-brand)" : "var(--border)"}`,
                    borderBottom: severityFilter === sev ? "2px solid var(--text-on-brand)" : "1px solid var(--border)",
                    borderRadius: 2,
                  }}
                >
                  {sev} ({sevCounts[sev]})
                </button>
              ))}
            </div>

            {filteredProblems.length === 0 ? (
              <div className="p-4 text-center text-xs" style={{ backgroundColor: "var(--ok-bg)", color: "var(--ok-fg)", border: "1px solid var(--ok-bd)", borderRadius: 4 }}>
                <CheckCircle size={18} weight="bold" className="mx-auto mb-1" />
                {problems.length === 0 ? "No problems detected. Ready to export." : "No problems match this filter."}
              </div>
            ) : (
              <ul className="space-y-1.5">
                {filteredProblems.map((p) => {
                  const isActive = activeProblem?.id === p.id;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => { setSelectedProblemId(p.id); setMobileTab("fix"); }}
                        className="w-full text-left p-2.5 cursor-pointer space-y-1"
                        style={{
                          backgroundColor: isActive ? "var(--brand-soft)" : "var(--bg-page)",
                          border: `1px solid ${isActive ? "var(--text-on-brand)" : "var(--border)"}`,
                          borderLeft: isActive ? "2px solid var(--text-on-brand)" : "1px solid var(--border)",
                          borderBottom: isActive ? "2px solid var(--text-on-brand)" : "1px solid var(--border)",
                          borderRadius: 4,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate" style={{ color: isActive ? "var(--text-on-brand)" : "var(--text)" }}>
                            {p.label}
                          </span>
                          <span className="font-mono text-xs font-semibold shrink-0" style={{ color: isActive ? "var(--text-on-brand)" : "var(--text-muted)" }}>
                            {p.count.toLocaleString()}
                          </span>
                        </div>
                        <SeverityBadge severity={p.severity} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Center: Virtualized data grid */}
        <main
          className={`${mobileTab === "data" ? "flex" : "hidden"} lg:flex flex-col gap-2 p-3 min-w-0`}
          style={{ borderTop: "1px solid var(--border)" }}
        >
          <div className="flex items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <MagnifyingGlass size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "var(--text-muted)" }} aria-hidden="true" />
              <input
                type="search"
                value={gridSearch}
                onChange={(e) => setGridSearch(e.target.value)}
                placeholder="Search rows..."
                aria-label="Search table rows"
                className="tl-input w-full pl-8 text-xs"
              />
            </div>
            <span className="font-mono text-xs hidden sm:inline" style={{ color: "var(--text-muted)" }}>
              Row {activeRow + 1} / {table.rows.length.toLocaleString()} (j/k to move)
            </span>
          </div>

          <VirtualDataGrid
            columns={table.columns}
            rows={showBefore && originalRows ? originalRows : table.rows}
            compareRows={!showBefore && history.length > 0 ? originalRows : null}
            maskPii={maskPii}
            maskStrategy={maskStrategy}
            customPiiRegex={settings.customPiiRegex || undefined}
            changedOnly={changedOnly && !showBefore}
            activeRowIndex={activeRow}
            onSelectRow={setActiveRow}
            globalFilter={gridSearch}
            height={560}
          />
        </main>

        {/* Right: Problem details & 5 sample diffs */}
        <aside
          className={`${mobileTab === "fix" ? "block" : "hidden"} lg:block overflow-y-auto`}
          style={{ backgroundColor: "var(--bg-surface)", borderLeft: "1px solid var(--border)", borderTop: "1px solid var(--border)" }}
          aria-label="Problem inspector"
        >
          <div className="tl-pane-header px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider">
            Inspector
          </div>
          <div className="p-4 space-y-4">
            {!activeProblem ? (
              <div className="py-8 text-center text-sm space-y-1" style={{ color: "var(--text-muted)" }}>
                <CheckCircle size={24} className="mx-auto" style={{ color: "var(--ok-fg)" }} />
                <p className="font-medium" style={{ color: "var(--text)" }}>All clear</p>
                <p className="text-xs">No remaining problem selected. Export when ready.</p>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <SeverityBadge severity={activeProblem.severity} />
                    <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      {activeProblem.count.toLocaleString()} affected
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold leading-snug">{activeProblem.label}</h2>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>
                    {activeProblem.description}
                  </p>
                  {activeProblem.columns.length > 0 && (
                    <p className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                      Columns: {activeProblem.columns.slice(0, 5).join(", ")}
                      {activeProblem.columns.length > 5 ? ` +${activeProblem.columns.length - 5}` : ""}
                    </p>
                  )}
                </div>

                {activeProblem.suggested_op === "mask_pii" && (
                  <label className="block">
                    <span className="text-xs font-medium block mb-1" style={{ color: "var(--text-muted)" }}>Masking strategy</span>
                    <select value={maskStrategy} onChange={(e) => setMaskStrategy(e.target.value as MaskStrategy)} className="tl-input w-full text-xs">
                      <option value="partial">Partial (e.g. a***@example.com)</option>
                      <option value="redact">Redact (e.g. [REDACTED:email])</option>
                      <option value="hash">Deterministic hash (hash:...)</option>
                    </select>
                  </label>
                )}

                {activeProblem.suggested_op === "fix_dates" && (
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={dayFirst} onChange={(e) => setDayFirst(e.target.checked)} />
                    <span>Prefer DD/MM/YYYY for ambiguous dates</span>
                  </label>
                )}

                <div className="space-y-2">
                  <div className="font-mono text-xs font-medium uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                    Preview ({activeProblem.samples.length} sample change{activeProblem.samples.length === 1 ? "" : "s"})
                  </div>
                  {activeProblem.samples.map((s, idx) => (
                    <div key={`${s.row}-${s.column}-${idx}`} className="p-2.5 space-y-1" style={{ backgroundColor: "var(--bg-page)", border: "1px solid var(--border)", borderRadius: 2 }}>
                      <div className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                        Row {s.row} · {s.column}
                      </div>
                      <div className="font-mono text-xs break-all" style={{ color: "var(--err-fg)" }}>
                        {s.before}
                      </div>
                      <div className="font-mono text-xs break-all font-medium" style={{ color: "var(--brand-ink)" }}>
                        -&gt; {s.after === "" ? "(empty)" : s.after}
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => void applyProblemFix(activeProblem)}
                  disabled={Boolean(loadingMsg)}
                  className="tl-btn-primary w-full py-2.5 text-sm cursor-pointer"
                >
                  Apply fix
                </button>
              </>
            )}
          </div>
        </aside>
      </div>

      <ExportDialog
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        rowCount={table.rows.length}
        cellsChanged={totalCellsChanged}
        rowsRemoved={totalRowsRemoved}
        hasSourceFile={Boolean(sourceFile)}
        protectFormulasDefault={settings.protectFormulas}
        onExport={handleExport}
      />

      <RecipeDialog
        open={recipeOpen}
        onClose={() => setRecipeOpen(false)}
        steps={history.map((h) => ({ op: h.op, params: h.params, enabled: true }))}
        onSave={onSaveRecipe}
      />
    </div>
  );
}
