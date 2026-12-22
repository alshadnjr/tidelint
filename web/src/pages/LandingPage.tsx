import {
  ArrowRight,
  Check,
  CheckCircle,
  Copy,
  Eye,
  EyeSlash,
  LockSimple,
  MinusCircle,
  ShieldCheck,
  XCircle,
} from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { StatusBadge } from "../components/StatusBadge";
import { VirtualDataGrid } from "../components/VirtualDataGrid";
import { SAMPLE_DATASET, applyOp } from "../lib/engine";

const DOCKER_CMD = "docker run -p 127.0.0.1:8000:8000 ghcr.io/alshadnjr/tidelint:latest";

function applyDemoClean() {
  let rows = SAMPLE_DATASET.rows;
  for (const [op, params] of [
    ["trim_normalize", {}],
    ["normalize_nulls", {}],
    ["drop_empty_rows", {}],
    ["fix_dates", { dayfirst: false }],
    ["fix_numbers", {}],
    ["normalize_booleans", { columns: ["active"] }],
    ["dedupe", { keep: "first", case_insensitive: true }],
    ["mask_pii", { strategy: "partial" }],
    ["neutralize_formulas", {}],
  ] as const) {
    rows = applyOp(SAMPLE_DATASET.columns, rows, op, params).rows;
  }
  return rows;
}

export function LandingPage({ onTrySample }: { onTrySample: () => void }) {
  const [showAfter, setShowAfter] = useState(false);
  const [maskDemo, setMaskDemo] = useState(true);
  const [copied, setCopied] = useState(false);

  const cleanedRows = useMemo(() => applyDemoClean(), []);
  const previewRows = showAfter ? cleanedRows : SAMPLE_DATASET.rows;

  const copyInstall = async () => {
    await navigator.clipboard.writeText(DOCKER_CMD);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div>
      {/* Full-width solid brand hero band */}
      <section className="tl-band w-full" style={{ borderBottom: "1px solid var(--text-on-brand)" }}>
        <div className="tl-reveal mx-auto max-w-[1200px] px-4 md:px-8 py-12 md:py-16">
          <div className="max-w-3xl space-y-5">
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--mark-fg)",
                color: "var(--text-on-brand)",
                border: "1px solid var(--text-on-brand)",
                borderRadius: 2,
              }}
            >
              <ShieldCheck size={13} weight="bold" aria-hidden="true" />
              <span>Self-hosted · Zero telemetry · CSV, Excel, JSON</span>
            </span>
            <h1
              className="font-bold tracking-tight"
              style={{
                fontSize: "clamp(32px, 5vw, 44px)",
                lineHeight: 1.08,
                letterSpacing: "-0.03em",
                color: "var(--text-on-brand)",
              }}
            >
              Clean messy spreadsheets in seconds, safely.
            </h1>
            <p className="text-base md:text-[17px] leading-relaxed" style={{ color: "var(--text-on-brand)", maxWidth: "62ch" }}>
              Upload a CSV, Excel, or JSON file. Tidelint surfaces duplicates, mixed dates, formula risks, and personal data, lets you preview every change before clicking apply, and ships with a stateless OpenAPI REST API.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/app"
                className="tl-btn-glass inline-flex items-center gap-2 px-5 py-2.5 text-sm"
              >
                <span>Open toolbox</span>
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={onTrySample}
                className="tl-btn-glass inline-flex items-center gap-2 px-5 py-2.5 text-sm cursor-pointer"
              >
                <span>Try a sample file</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Product preview on white/sky-50 canvas */}
      <div className="mx-auto max-w-[1200px] px-4 md:px-8 py-10 md:py-14 space-y-16">
        <section className="tl-reveal space-y-3" aria-label="Interactive before and after preview">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge tone="info" label="Sample data (synthetic)" />
              <span className="font-mono text-xs" style={{ color: "var(--text-muted)" }}>
                {showAfter
                  ? `${cleanedRows.length} cleaned rows · PII masked · formulas neutralized`
                  : `${SAMPLE_DATASET.rows.length} messy rows · 10 issue types`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMaskDemo((m) => !m)}
                className="tl-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                aria-pressed={maskDemo}
              >
                {maskDemo ? <EyeSlash size={14} /> : <Eye size={14} />}
                <span>{maskDemo ? "PII masked" : "PII revealed"}</span>
              </button>
              <div
                className="inline-flex"
                style={{ border: "1px solid var(--border-control)", borderRadius: 4, overflow: "hidden" }}
                role="group"
                aria-label="Before or after toggle"
              >
                <button
                  type="button"
                  onClick={() => setShowAfter(false)}
                  aria-pressed={!showAfter}
                  className="px-3 py-1.5 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: !showAfter ? "var(--brand-soft)" : "var(--bg-surface)",
                    color: !showAfter ? "var(--text-on-brand)" : "var(--text)",
                    borderBottom: !showAfter ? "2px solid var(--text-on-brand)" : "2px solid transparent",
                  }}
                >
                  Before
                </button>
                <button
                  type="button"
                  onClick={() => setShowAfter(true)}
                  aria-pressed={showAfter}
                  className="px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: showAfter ? "var(--brand-soft)" : "var(--bg-surface)",
                    color: showAfter ? "var(--text-on-brand)" : "var(--text)",
                    borderLeft: "1px solid var(--border-control)",
                    borderBottom: showAfter ? "2px solid var(--text-on-brand)" : "2px solid transparent",
                  }}
                >
                  After (one click)
                </button>
              </div>
            </div>
          </div>
          <VirtualDataGrid
            columns={SAMPLE_DATASET.columns}
            rows={previewRows}
            compareRows={showAfter ? SAMPLE_DATASET.rows : null}
            maskPii={maskDemo}
            height={296}
            compact
          />
        </section>

        {/* 3-step explanation */}
        <section className="tl-reveal space-y-5">
          <h2 className="text-xl font-semibold" style={{ letterSpacing: "-0.015em" }}>
            Three steps, zero guesswork
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              ["01", "Drop your file", "CSV, TSV, JSON, and JSONL parse in your browser via a Web Worker. Excel (.xlsx) runs statelessly on this server and is never stored."],
              ["02", "Preview every fix", "Problems are grouped by type and severity with live counts. Inspect 5 real before-to-after cell changes before clicking Apply fix."],
              ["03", "Export or automate", "Download formula-safe CSV, TSV, Excel, JSON, or JSONL, or save the exact steps as a reusable JSON recipe with a ready-to-run curl command."],
            ].map(([num, title, body]) => (
              <div key={num} className="tl-card overflow-hidden">
                <div className="tl-pane-header px-5 py-2 font-mono text-xs font-semibold" style={{ color: "var(--brand-ink)" }}>
                  STEP {num}
                </div>
                <div className="p-5 space-y-2">
                  <h3 className="text-base font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-muted)" }}>{body}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* One-line Docker install */}
        <section className="tl-reveal tl-card overflow-hidden">
          <div className="tl-pane-header px-6 py-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Run offline in one command</h2>
            <button type="button" onClick={copyInstall} className="tl-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer">
              {copied ? <Check size={14} weight="bold" /> : <Copy size={14} />}
              <span>{copied ? "Copied" : "Copy command"}</span>
            </button>
          </div>
          <div className="p-6 space-y-3">
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Binds to <code className="font-mono">127.0.0.1</code> by default. No JVM, no database, no external network calls.
            </p>
            <pre tabIndex={0} className="tl-code-block font-mono text-xs md:text-sm p-3 overflow-x-auto">
              {DOCKER_CMD}
            </pre>
          </div>
        </section>

        {/* Honest comparison with OpenRefine */}
        <section className="tl-reveal space-y-4">
          <div>
            <h2 className="text-xl font-semibold" style={{ letterSpacing: "-0.015em" }}>
              Honest comparison with OpenRefine
            </h2>
            <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>
              OpenRefine is excellent for deep research clustering and reconciliation. Tidelint focuses on fast, calm, repeatable cleaning for everyday ops teams.
            </p>
          </div>
          <div className="tl-card overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison with OpenRefine">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr style={{ backgroundColor: "var(--bg-subtle)", borderBottom: "1px solid var(--border)" }}>
                  <th className="p-3 font-medium">Capability</th>
                  <th className="p-3 font-medium">Tidelint</th>
                  <th className="p-3 font-medium">OpenRefine</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Built-in PII masking (partial, redact, hash)", "Yes", "No", "ok", "no"],
                  ["Stateless OpenAPI REST API + curl recipes", "Yes", "Limited", "ok", "partial"],
                  ["Formula-injection neutralization on export", "Default on", "Manual", "ok", "partial"],
                  ["Zero JVM / small Docker footprint", "Python + React", "Java JVM", "ok", "partial"],
                  ["Deep phonetic/key-collision clustering & Wikidata", "Not yet", "Best-in-class", "no", "ok"],
                  ["Local privacy, zero telemetry", "Yes", "Yes", "ok", "ok"],
                ].map(([cap, tl, or, tlSt, orSt], idx) => (
                  <tr
                    key={cap}
                    style={{
                      backgroundColor: idx % 2 === 1 ? "var(--bg-page)" : "var(--bg-surface)",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <td className="p-3 font-medium">{cap}</td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1.5">
                        {tlSt === "ok" ? (
                          <CheckCircle size={15} style={{ color: "var(--ok-fg)" }} aria-hidden="true" />
                        ) : tlSt === "partial" ? (
                          <MinusCircle size={15} style={{ color: "var(--warn-fg)" }} aria-hidden="true" />
                        ) : (
                          <XCircle size={15} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
                        )}
                        <span>{tl}</span>
                      </span>
                    </td>
                    <td className="p-3" style={{ color: "var(--text-muted)" }}>
                      <span className="inline-flex items-center gap-1.5">
                        {orSt === "ok" ? (
                          <CheckCircle size={15} style={{ color: "var(--ok-fg)" }} aria-hidden="true" />
                        ) : orSt === "partial" ? (
                          <MinusCircle size={15} style={{ color: "var(--warn-fg)" }} aria-hidden="true" />
                        ) : (
                          <XCircle size={15} style={{ color: "var(--text-muted)" }} aria-hidden="true" />
                        )}
                        <span>{or}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Footer in bg-subtle with a brand top rule */}
      <footer className="tl-footer w-full">
        <div className="mx-auto max-w-[1200px] px-4 md:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 text-sm" style={{ color: "var(--text-muted)" }}>
            <LockSimple size={18} className="shrink-0 mt-0.5" style={{ color: "var(--brand-ink)" }} aria-hidden="true" />
            <span>
              <strong style={{ color: "var(--text)" }}>Privacy by default:</strong> CSV, TSV, and JSON preview locally in your browser via a Web Worker. Server transforms run statelessly in memory and are never stored. Zero analytics or trackers.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm font-medium shrink-0">
            <a href="https://github.com/alshadnjr/tidelint" target="_blank" rel="noreferrer" style={{ color: "var(--brand-ink)" }}>GitHub</a>
            <Link to="/api-docs" style={{ color: "var(--brand-ink)" }}>API Docs</Link>
            <Link to="/about" style={{ color: "var(--brand-ink)" }}>Licenses</Link>
            <a href="https://github.com/sponsors/alshadnjr" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1" style={{ color: "var(--brand-ink)" }}>
              <ShieldCheck size={14} aria-hidden="true" />
              <span>Sponsor</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
