import { Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { StatusBadge } from "../components/StatusBadge";
import { fetchMeta, type ApiMeta } from "../lib/api";
import type { MaskStrategy, SettingsState } from "../lib/types";

export function SettingsPage({
  settings,
  onChange,
  onClearSession,
}: {
  settings: SettingsState;
  onChange: (next: SettingsState) => void;
  onClearSession: () => void;
}) {
  const [meta, setMeta] = useState<ApiMeta | null>(null);
  const [metaErr, setMetaErr] = useState("");
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    fetchMeta().then(setMeta).catch(() => setMetaErr("Server unreachable — showing client defaults."));
  }, []);

  return (
    <div className="mx-auto max-w-3xl px-4 md:px-8 py-10 space-y-6">
      <div className="space-y-1">
        <h1 className="text-[28px] font-semibold tracking-tight">Settings</h1>
        <p className="text-sm" style={{ color: "var(--tl-text-muted)" }}>
          Preferences stay in your browser local storage only. Zero telemetry or remote sync.
        </p>
      </div>

      <div className="tl-card p-5 space-y-4">
        <h2 className="text-base font-semibold">Appearance</h2>
        <label className="block max-w-xs">
          <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Theme</span>
          <select value={settings.theme} onChange={(e) => onChange({ ...settings, theme: e.target.value as SettingsState["theme"] })} className="tl-input w-full">
            <option value="light">Light (sky blue &amp; white)</option>
            <option value="dark">Dark (deep navy)</option>
            <option value="system">Match operating system</option>
          </select>
        </label>
      </div>

      <div className="tl-card p-5 space-y-4">
        <h2 className="text-base font-semibold">Personal data (PII) masking</h2>
        <label className="flex items-start gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={settings.maskPreviewByDefault}
            onChange={(e) => onChange({ ...settings, maskPreviewByDefault: e.target.checked })}
            className="mt-1"
          />
          <span>
            Mask detected personal data in grid previews by default
            <span className="block text-xs" style={{ color: "var(--tl-text-muted)" }}>Recommended for shared screens and demos.</span>
          </span>
        </label>

        <label className="block max-w-xs">
          <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>Default masking strategy</span>
          <select
            value={settings.defaultMaskStrategy}
            onChange={(e) => onChange({ ...settings, defaultMaskStrategy: e.target.value as MaskStrategy })}
            className="tl-input w-full"
          >
            <option value="partial">Partial (preserve shape)</option>
            <option value="redact">Redact ([REDACTED:type])</option>
            <option value="hash">Deterministic hash (hash:...)</option>
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium block mb-1" style={{ color: "var(--tl-text-muted)" }}>
            Custom PII regex (optional, max 200 chars)
          </span>
          <input
            type="text"
            value={settings.customPiiRegex}
            onChange={(e) => onChange({ ...settings, customPiiRegex: e.target.value.slice(0, 200) })}
            placeholder="e.g. EMP-\d{5}"
            className="tl-input w-full font-mono text-xs"
          />
        </label>
      </div>

      <div className="tl-card p-5 space-y-4">
        <h2 className="text-base font-semibold">Safety &amp; server limits</h2>
        <label className="flex items-start gap-2.5 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={settings.protectFormulas}
            onChange={(e) => onChange({ ...settings, protectFormulas: e.target.checked })}
            className="mt-1"
          />
          <span>
            Protect CSV/TSV/Excel exports from formula injection
            <span className="block text-xs" style={{ color: "var(--tl-text-muted)" }}>Prefixes cells starting with =, +, -, @ with a single quote (preserving plain negative numbers).</span>
          </span>
        </label>

        {meta ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            {[
              ["Max upload", `${meta.max_upload_mb} MB`],
              ["Server preview", `${meta.max_preview_rows} rows`],
              ["Storage", meta.storage_mode],
              ["Telemetry", meta.telemetry ? "on" : "off"],
            ].map(([k, v]) => (
              <div key={k} className="p-2.5" style={{ backgroundColor: "var(--tl-bg)", border: "1px solid var(--tl-border)", borderRadius: 2 }}>
                <div className="text-xs" style={{ color: "var(--tl-text-muted)" }}>{k}</div>
                <div className="font-mono text-xs font-medium mt-0.5">{v}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs" style={{ color: "var(--tl-text-muted)" }}>{metaErr || "Checking server limits..."}</p>
        )}
      </div>

      <div className="tl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Clear active workspace</h2>
          <p className="text-xs" style={{ color: "var(--tl-text-muted)" }}>Removes loaded rows and undo history from memory.</p>
        </div>
        <div className="flex items-center gap-2">
          {cleared && <StatusBadge tone="ok" label="Cleared" />}
          <button
            type="button"
            onClick={() => { onClearSession(); setCleared(true); setTimeout(() => setCleared(false), 1800); }}
            className="tl-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
          >
            <Trash size={14} />
            <span>Clear session</span>
          </button>
        </div>
      </div>
    </div>
  );
}
