import { ArrowClockwise, Check, Copy, WarningCircle } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { StatusBadge } from "../components/StatusBadge";
import { fetchOpenApi, type OpenApiSpec } from "../lib/api";

export function ApiDocsPage() {
  const [spec, setSpec] = useState<OpenApiSpec | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("ALL");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const s = await fetchOpenApi();
      setSpec(s);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not reach backend /openapi.json");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const endpoints = useMemo(() => {
    if (!spec) return [];
    const list: { path: string; method: string; summary: string; description: string; tags: string[] }[] = [];
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, info] of Object.entries(methods)) {
        const up = method.toUpperCase();
        if (methodFilter !== "ALL" && up !== methodFilter) continue;
        const hay = `${path} ${up} ${info.summary || ""} ${info.description || ""}`.toLowerCase();
        if (search && !hay.includes(search.toLowerCase())) continue;
        list.push({ path, method: up, summary: info.summary || path, description: info.description || "", tags: info.tags || [] });
      }
    }
    return list;
  }, [spec, search, methodFilter]);

  const copyCurl = async (key: string, method: string, path: string) => {
    const cmd = method === "GET"
      ? `curl http://127.0.0.1:8000${path}`
      : `curl -X ${method} http://127.0.0.1:8000${path} -F "file=@data.csv"`;
    await navigator.clipboard.writeText(cmd);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div>
      <section className="tl-band w-full" style={{ borderBottom: "1px solid var(--text-on-brand)" }}>
        <div className="mx-auto max-w-5xl px-4 md:px-8 py-8 space-y-1">
          <h1 className="text-[28px] font-bold tracking-tight" style={{ color: "var(--text-on-brand)" }}>API Docs</h1>
          <p className="text-sm" style={{ color: "var(--text-on-brand)" }}>
            Loaded live from <code className="font-mono">/openapi.json</code> with zero invented endpoints and zero external CDNs.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4 md:px-8 py-8 space-y-6">
        {loading && (
          <div className="tl-card p-5 space-y-3" role="status">
            <p className="text-sm font-medium">Loading OpenAPI 3.1 specification...</p>
            <div className="tl-progress-bar" />
            <div className="tl-skeleton h-10 w-full" />
            <div className="tl-skeleton h-10 w-3/4" />
          </div>
        )}

        {!loading && error && (
          <div className="tl-card p-5 space-y-3" role="alert" style={{ borderColor: "var(--err-bd)" }}>
            <div className="flex items-start gap-2.5 text-sm" style={{ color: "var(--err-fg)" }}>
              <WarningCircle size={18} weight="bold" className="shrink-0 mt-0.5" />
              <div>
                <div className="font-medium">Backend API unreachable</div>
                <p className="text-xs mt-1">{error}. Start the FastAPI server on port 8000 (or run Docker) to inspect the live spec.</p>
              </div>
            </div>
            <button type="button" onClick={() => void load()} className="tl-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer">
              <ArrowClockwise size={14} />
              <span>Retry</span>
            </button>
          </div>
        )}

        {!loading && spec && (
          <>
            <div className="tl-card overflow-hidden">
              <div className="tl-pane-header px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge tone="ok" label="Live OpenAPI" />
                  <span className="font-mono text-xs font-medium">{spec.info.title} v{spec.info.version}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter endpoints..." aria-label="Filter endpoints" className="tl-input text-xs" />
                  <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} aria-label="Filter by HTTP method" className="tl-input text-xs">
                    <option value="ALL">All methods</option>
                    <option value="GET">GET</option>
                    <option value="POST">POST</option>
                    <option value="DELETE">DELETE</option>
                  </select>
                </div>
              </div>

              {endpoints.length === 0 ? (
                <div className="p-8 text-center text-sm" style={{ color: "var(--text-muted)" }}>
                  No endpoints match your filter.
                </div>
              ) : (
                <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="API endpoints table">
                  <table className="w-full text-sm text-left border-collapse">
                    <thead>
                      <tr style={{ backgroundColor: "var(--bg-subtle)", borderBottom: "1px solid var(--border)" }}>
                        <th className="p-3 font-medium">Method</th>
                        <th className="p-3 font-medium">Endpoint</th>
                        <th className="p-3 font-medium">Summary</th>
                        <th className="p-3 font-medium text-right">Snippet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {endpoints.map((ep, idx) => {
                        const key = `${ep.method}:${ep.path}`;
                        return (
                          <tr
                            key={key}
                            style={{
                              backgroundColor: idx % 2 === 1 ? "var(--bg-page)" : "var(--bg-surface)",
                              borderBottom: "1px solid var(--border)",
                            }}
                          >
                            <td className="p-3 align-middle">
                              <span
                                className="font-mono text-xs font-semibold px-2 py-0.5 inline-block"
                                style={{
                                  backgroundColor: ep.method === "GET" ? "var(--info-bg)" : ep.method === "POST" ? "var(--ok-bg)" : "var(--err-bg)",
                                  color: ep.method === "GET" ? "var(--info-fg)" : ep.method === "POST" ? "var(--ok-fg)" : "var(--err-fg)",
                                  border: `1px solid ${ep.method === "GET" ? "var(--info-bd)" : ep.method === "POST" ? "var(--ok-bd)" : "var(--err-bd)"}`,
                                  borderRadius: 2,
                                }}
                              >
                                {ep.method}
                              </span>
                            </td>
                            <td className="p-3 align-middle">
                              <code className="font-mono text-xs md:text-sm font-medium break-all">{ep.path}</code>
                            </td>
                            <td className="p-3 align-middle text-xs" style={{ color: "var(--text-muted)" }}>
                              {ep.summary}
                            </td>
                            <td className="p-3 align-middle text-right">
                              <button
                                type="button"
                                onClick={() => void copyCurl(key, ep.method, ep.path)}
                                className="tl-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs shrink-0 cursor-pointer"
                              >
                                {copiedKey === key ? <Check size={13} /> : <Copy size={13} />}
                                <span>{copiedKey === key ? "Copied" : "Copy curl"}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
