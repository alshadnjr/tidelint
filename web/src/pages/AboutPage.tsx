import { ArrowSquareOut, LockSimple, ShieldCheck } from "@phosphor-icons/react";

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
    <div>
      <section className="tl-band w-full" style={{ borderBottom: "1px solid var(--text-on-brand)" }}>
        <div className="mx-auto max-w-4xl px-4 md:px-8 py-8 space-y-2">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--mark-fg)",
              color: "var(--text-on-brand)",
              border: "1px solid var(--text-on-brand)",
              borderRadius: 2,
            }}
          >
            <ShieldCheck size={13} weight="bold" aria-hidden="true" />
            <span>v0.1.0 · Open-source build</span>
          </span>
          <h1 className="text-[28px] font-bold tracking-tight" style={{ color: "var(--text-on-brand)" }}>About Tidelint</h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-on-brand)", maxWidth: "68ch" }}>
            Tidelint is a self-hosted data toolbox for cleaning, deduplicating, validating, converting, and masking personal data in CSV, TSV, Excel, and JSON files for non-technical staff and the engineers who support them.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl px-4 md:px-8 py-8 space-y-8">
        <div className="tl-card overflow-hidden">
          <div className="tl-pane-header px-5 py-3 flex items-center gap-2 font-semibold text-base">
            <LockSimple size={18} style={{ color: "var(--brand-ink)" }} aria-hidden="true" />
            <span>Privacy &amp; architecture honesty</span>
          </div>
          <ul className="p-5 space-y-2 text-sm" style={{ color: "var(--text-muted)" }}>
            <li>CSV, TSV, JSON, and JSONL previews and transforms run locally inside your browser using a Web Worker.</li>
            <li>Excel (.xlsx) inspection and conversion, plus REST API calls, run statelessly on this server in memory and are never written to disk by default.</li>
            <li>Zero third-party trackers, zero analytics pixels, zero external fonts or CDNs.</li>
            <li>Structured server logs record only metadata (request ID, route, status, duration ms), never file contents or raw PII.</li>
          </ul>
        </div>

        <div className="space-y-3">
          <h2 className="text-lg font-semibold">Open-source library licenses</h2>
          <div className="tl-card overflow-x-auto" tabIndex={0} role="region" aria-label="Library licenses table">
            <table className="w-full text-sm text-left border-collapse">
              <thead>
                <tr style={{ backgroundColor: "var(--bg-subtle)", borderBottom: "1px solid var(--border)" }}>
                  <th className="p-3 font-medium">Library</th>
                  <th className="p-3 font-medium">License</th>
                  <th className="p-3 font-medium">Purpose</th>
                </tr>
              </thead>
              <tbody>
                {LIBRARIES.map(([name, lic, role], idx) => (
                  <tr
                    key={name}
                    style={{
                      backgroundColor: idx % 2 === 1 ? "var(--bg-page)" : "var(--bg-surface)",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <td className="p-3 font-medium">{name}</td>
                    <td className="p-3 font-mono text-xs">{lic}</td>
                    <td className="p-3" style={{ color: "var(--text-muted)" }}>{role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 text-sm font-medium">
          <a href="https://github.com/alshadnjr/tidelint" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1" style={{ color: "var(--brand-ink)" }}>
            <span>GitHub repository</span>
            <ArrowSquareOut size={14} />
          </a>
          <a href="https://github.com/sponsors/alshadnjr" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1" style={{ color: "var(--brand-ink)" }}>
            <span>Sponsor development</span>
            <ArrowSquareOut size={14} />
          </a>
        </div>
      </div>
    </div>
  );
}
