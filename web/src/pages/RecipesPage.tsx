import { Check, Copy, DownloadSimple, Play, Trash, UploadSimple } from "@phosphor-icons/react";
import { useRef, useState } from "react";
import { StatusBadge } from "../components/StatusBadge";
import { buildCurl } from "../lib/engine";
import type { Recipe, TransformStep } from "../lib/types";

export function RecipesPage({
  recipes,
  onRunRecipe,
  onImportRecipe,
  onDeleteRecipe,
}: {
  recipes: Recipe[];
  onRunRecipe: (steps: TransformStep[]) => void;
  onImportRecipe: (name: string, description: string, steps: TransformStep[]) => Promise<void>;
  onDeleteRecipe: (id: string) => Promise<void>;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const copyCurl = async (r: Recipe) => {
    await navigator.clipboard.writeText(buildCurl(r.steps, "csv"));
    setCopiedId(r.id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const downloadJson = (r: Recipe) => {
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${r.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File) => {
    setErr("");
    try {
      const text = await file.text();
      const obj = JSON.parse(text);
      if (!Array.isArray(obj.steps) || obj.steps.length === 0) {
        throw new Error("Recipe JSON must contain a non-empty 'steps' array.");
      }
      await onImportRecipe(String(obj.name || file.name.replace(/\.json$/i, "")), String(obj.description || "Imported recipe"), obj.steps);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Invalid recipe JSON");
    }
  };

  return (
    <div>
      <section className="tl-band w-full" style={{ borderBottom: "1px solid var(--text-on-brand)" }}>
        <div className="mx-auto max-w-5xl px-4 md:px-8 py-8 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-[28px] font-bold tracking-tight" style={{ color: "var(--text-on-brand)" }}>Recipes</h1>
            <p className="text-sm" style={{ color: "var(--text-on-brand)" }}>
              Ordered, reusable transform blocks. Run them in the workspace or automate them via the REST API.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--mark-fg)",
                color: "var(--text-on-brand)",
                border: "1px solid var(--text-on-brand)",
                borderRadius: 4,
              }}
            >
              <UploadSimple size={15} />
              <span>Import JSON</span>
            </button>
            <input ref={inputRef} type="file" accept=".json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ""; }} />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 md:px-8 py-8 space-y-6">
        {err && (
          <div className="p-3 text-sm" role="alert" style={{ backgroundColor: "var(--err-bg)", color: "var(--err-fg)", border: "1px solid var(--err-bd)", borderRadius: 4 }}>
            {err}
          </div>
        )}

        {recipes.length === 0 ? (
          <div className="tl-card p-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            No recipes saved yet. Apply fixes in the workspace and click Recipe to save one.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {recipes.map((r) => (
              <div key={r.id} className="tl-card overflow-hidden">
                <div className="tl-pane-header px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold">{r.name}</h2>
                    {r.builtin ? <StatusBadge tone="info" label="Built-in" /> : <StatusBadge tone="ok" label="Custom" />}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button type="button" onClick={() => onRunRecipe(r.steps)} className="tl-btn-primary inline-flex items-center gap-1 px-3 py-1.5 text-xs cursor-pointer">
                      <Play size={13} weight="bold" />
                      <span>Run in workspace</span>
                    </button>
                    <button type="button" onClick={() => void copyCurl(r)} className="tl-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer">
                      {copiedId === r.id ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedId === r.id ? "Copied" : "Copy curl"}</span>
                    </button>
                    <button type="button" onClick={() => downloadJson(r)} className="tl-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer" aria-label={`Export ${r.name} as JSON`}>
                      <DownloadSimple size={13} />
                      <span>JSON</span>
                    </button>
                    {!r.builtin && (
                      <button type="button" onClick={() => void onDeleteRecipe(r.id)} className="tl-btn-destructive inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer" aria-label={`Delete ${r.name}`}>
                        <Trash size={13} />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-5 space-y-3">
                  <p className="text-sm" style={{ color: "var(--text-muted)" }}>{r.description}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {r.steps.map((s, i) => (
                      <span
                        key={`${s.op}-${i}`}
                        className="font-mono text-xs px-2 py-1"
                        style={{
                          backgroundColor: "var(--bg-subtle)",
                          color: "var(--text)",
                          border: "1px solid var(--border)",
                          borderRadius: 2,
                        }}
                      >
                        {i + 1}. {s.op}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
