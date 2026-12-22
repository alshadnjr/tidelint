import { Check, Copy, DownloadSimple, FloppyDisk, ShieldCheck, X } from "@phosphor-icons/react";
import { useState } from "react";
import { buildCurl } from "../lib/engine";
import type { FileFormat, TransformStep } from "../lib/types";

export function ExportDialog({
  open,
  onClose,
  rowCount,
  cellsChanged,
  rowsRemoved,
  hasSourceFile,
  protectFormulasDefault,
  onExport,
}: {
  open: boolean;
  onClose: () => void;
  rowCount: number;
  cellsChanged: number;
  rowsRemoved: number;
  hasSourceFile: boolean;
  protectFormulasDefault: boolean;
  onExport: (format: FileFormat, delimiter: string, encoding: string, protectFormulas: boolean) => Promise<void>;
}) {
  const [format, setFormat] = useState<FileFormat>("csv");
  const [delimiter, setDelimiter] = useState(",");
  const [encoding, setEncoding] = useState("utf-8");
  const [protect, setProtect] = useState(protectFormulasDefault);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await onExport(format, delimiter, encoding, protect);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Export failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ backgroundColor: "rgba(11, 22, 32, 0.55)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Export cleaned file"
      onClick={onClose}
    >
      <div className="tl-card w-full max-w-md p-5 tl-reveal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-3" style={{ borderBottom: "1px solid var(--tl-border)" }}>
          <h2 className="text-base font-semibold">Export cleaned file</h2>
          <button type="button" onClick={onClose} aria-label="Close export dialog" className="p-1 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-3 gap-2 p-2.5 text-center" style={{ backgroundColor: "var(--tl-bg)", border: "1px solid var(--tl-border)", borderRadius: 2 }}>
            <div>
              <div className="font-mono text-base font-medium">{rowCount.toLocaleString()}</div>
              <div className="text-xs" style={{ color: "var(--tl-text-muted)" }}>Rows out</div>
            </div>
            <div>
              <div className="font-mono text-base font-medium">{cellsChanged.toLocaleString()}</div>
              <div className="text-xs" style={{ color: "var(--tl-text-muted)" }}>Cells fixed</div>
            </div>
            <div>
              <div className="font-mono text-base font-medium">{rowsRemoved.toLocaleString()}</div>
              <div className="text-xs" style={{ color: "var(--tl-text-muted)" }}>Removed</div>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Format</span>
            <select value={format} onChange={(e) => setFormat(e.target.value as FileFormat)} className="tl-input w-full">
              <option value="csv">CSV (.csv)</option>
              <option value="tsv">TSV (.tsv)</option>
              <option value="json">JSON (.json)</option>
              <option value="jsonl">JSONL (.jsonl)</option>
              <option value="xlsx" disabled={!hasSourceFile}>
                Excel (.xlsx){hasSourceFile ? " — via server" : " — upload file to enable"}
              </option>
            </select>
          </label>

          {format === "csv" && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Delimiter</span>
                <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className="tl-input w-full">
                  <option value=",">Comma (,)</option>
                  <option value=";">Semicolon (;)</option>
                  <option value="|">Pipe (|)</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Encoding</span>
                <select value={encoding} onChange={(e) => setEncoding(e.target.value)} className="tl-input w-full">
                  <option value="utf-8">UTF-8</option>
                  <option value="utf-8-sig">UTF-8 (Excel BOM)</option>
                </select>
              </label>
            </div>
          )}

          <label className="flex items-start gap-2 p-2.5 cursor-pointer" style={{ backgroundColor: "var(--tl-ok-bg)", border: "1px solid var(--tl-ok-bd)", borderRadius: 2 }}>
            <input type="checkbox" checked={protect} onChange={(e) => setProtect(e.target.checked)} className="mt-0.5" />
            <span className="text-xs" style={{ color: "var(--tl-ok-fg)" }}>
              <ShieldCheck size={13} weight="bold" className="inline mr-1" aria-hidden="true" />
              Protect against spreadsheet formula injection (prefixes cells starting with =, +, -, @ with &apos;)
            </span>
          </label>

          {error && (
            <p className="text-xs p-2" style={{ backgroundColor: "var(--tl-err-bg)", color: "var(--tl-err-fg)", border: "1px solid var(--tl-err-bd)", borderRadius: 2 }}>
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="tl-btn-secondary px-3 py-2 text-sm cursor-pointer">
              Cancel
            </button>
            <button type="button" disabled={busy} onClick={submit} className="tl-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm cursor-pointer">
              <DownloadSimple size={15} weight="bold" aria-hidden="true" />
              <span>{busy ? "Preparing..." : "Download"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function RecipeDialog({
  open,
  onClose,
  steps,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  steps: TransformStep[];
  onSave: (name: string, description: string, steps: TransformStep[]) => Promise<void>;
}) {
  const [name, setName] = useState("My cleaning recipe");
  const [desc, setDesc] = useState("Saved from Tidelint workspace");
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState("");

  if (!open) return null;
  const curl = buildCurl(steps, "csv");

  const copyCurl = async () => {
    await navigator.clipboard.writeText(curl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSave = async () => {
    setErr("");
    try {
      await onSave(name.trim() || "Untitled recipe", desc.trim(), steps);
      setSaved(true);
      setTimeout(() => { setSaved(false); onClose(); }, 900);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not save recipe");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ backgroundColor: "rgba(11, 22, 32, 0.55)" }}
      role="dialog"
      aria-modal="true"
      aria-label="Save as recipe"
      onClick={onClose}
    >
      <div className="tl-card w-full max-w-xl p-5 tl-reveal" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between pb-3" style={{ borderBottom: "1px solid var(--tl-border)" }}>
          <h2 className="text-base font-semibold">Save as recipe</h2>
          <button type="button" onClick={onClose} aria-label="Close recipe dialog" className="p-1 cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Recipe name</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="tl-input w-full" />
          </label>
          <label className="block">
            <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Description</span>
            <input type="text" value={desc} onChange={(e) => setDesc(e.target.value)} className="tl-input w-full" />
          </label>
          <div>
            <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>
              Steps ({steps.length})
            </span>
            <div className="flex flex-wrap gap-1.5">
              {steps.map((s, i) => (
                <span key={`${s.op}-${i}`} className="font-mono text-xs px-2 py-1" style={{ backgroundColor: "var(--tl-chip-bg)", color: "var(--tl-chip-text)", borderRadius: 2 }}>
                  {i + 1}. {s.op}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-medium" style={{ color: "var(--tl-text-muted)" }}>Equivalent curl command</span>
              <button type="button" onClick={copyCurl} className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer" style={{ color: "var(--tl-accent)" }}>
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? "Copied" : "Copy curl"}</span>
              </button>
            </div>
            <pre className="font-mono text-xs p-3 overflow-x-auto" style={{ backgroundColor: "var(--tl-bg)", border: "1px solid var(--tl-border)", borderRadius: 2 }}>
              {curl}
            </pre>
          </div>
          {err && (
            <p className="text-xs p-2" style={{ backgroundColor: "var(--tl-err-bg)", color: "var(--tl-err-fg)", border: "1px solid var(--tl-err-bd)", borderRadius: 2 }}>
              {err}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="tl-btn-secondary px-3 py-2 text-sm cursor-pointer">
              Cancel
            </button>
            <button type="button" onClick={handleSave} disabled={steps.length === 0} className="tl-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm cursor-pointer">
              {saved ? <Check size={15} weight="bold" /> : <FloppyDisk size={15} weight="bold" />}
              <span>{saved ? "Saved" : "Save recipe"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
