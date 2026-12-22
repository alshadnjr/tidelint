import { ArrowSquareOut, LockSimple } from "@phosphor-icons/react";
import { StatusBadge } from "../components/StatusBadge";

const LIBRARIES = [
  ["React / React DOM", "MIT", "UI rendering"],
  ["React Router DOM", "MIT", "Client-side routing"],
  ["Tailwind CSS", "MIT", "Utility styling"],
  ["TanStack Table v8", "MIT", "Headless sorting & filtering"],
  ["TanStack Virtual v3", "MIT", "100k-row viewport virtualization"],
  ["Phosphor Icons", "MIT", "UI icon system"],
  ["IBM Plex Sans & Mono", "OFL-1.1", "Self-hosted offline typography"],
  ["Vite / TypeScript", "MIT / Apache-2.0", "Build toolchain & type checking"],
  ["FastAPI / Starlette", "MIT / BSD-3-Clause", "Stateless REST API + OpenAPI 3.1"],
  ["Pydantic v2", "MIT", "Schema validation"],
  ["openpyxl", "MIT", "Excel (.xlsx) read/write"],
  ["charset-normalizer", "MIT", "Text encoding detection"],
];

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 md:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <StatusBadge tone="info" label="v0.1.0 · Open-source build" />
        <h1 className="text-[28px] font-semibold tracking-tight">About Tidelint</h1>
        <p className="text-sm leading-relaxed" style={{ color: "var(--tl-text-muted)" }}>
          Tidelint is a self-hosted data toolbox for cleaning, deduplicating, validating, converting, and masking personal data in CSV, TSV, Excel, and JSON files—built for non-technical staff and the engineers who support them.
        </p>
      </div>

      <div className="tl-card p-5 space-y-3">
        <div className="flex items-center gap-2 font-semibold text-base">
          <LockSimple size={18} style={{ color: "var(--tl-accent)" }} aria-hidden="true" />
          <span>Privacy &amp; architecture honesty</span>
        </div>
        <ul className="space-y-2 text-sm" style={{ color: "var(--tl-text-muted)" }}>
          <li>CSV, TSV, JSON, and JSONL previews and transforms run locally inside your browser using a Web Worker.</li>
          <li>Excel (.xlsx) inspection and conversion, plus REST API calls, run statelessly on this server in memory and are never written to disk by default.</li>
          <li>Zero third-party trackers, zero analytics pixels, zero external fonts or CDNs.</li>
          <li>Structured server logs record only metadata (request ID, route, status, duration ms)—never file contents or raw PII.</li>
        </ul>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Open-source library licenses</h2>
        <div className="tl-card overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr style={{ backgroundColor: "var(--tl-surface-subtle)", borderBottom: "1px solid var(--tl-border)" }}>
                <th className="p-3 font-medium">Library</th>
                <th className="p-3 font-medium">License</th>
                <th className="p-3 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: "var(--tl-border)" }}>
              {LIBRARIES.map(([name, lic, role]) => (
                <tr key={name}>
                  <td className="p-3 font-medium">{name}</td>
                  <td className="p-3 font-mono text-xs">{lic}</td>
                  <td className="p-3" style={{ color: "var(--tl-text-muted)" }}>{role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <a href="https://github.com/alshadnjr/tidelint" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1" style={{ color: "var(--tl-accent)" }}>
          <span>GitHub repository</span>
          <ArrowSquareOut size={14} />
        </a>
        <a href="https://github.com/sponsors/alshadnjr" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1" style={{ color: "var(--tl-accent)" }}>
          <span>Sponsor development</span>
          <ArrowSquareOut size={14} />
        </a>
      </div>
    </div>
  );
}
