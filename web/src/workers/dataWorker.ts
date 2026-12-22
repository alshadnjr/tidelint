import { applyOp, detectProblems, parseCsvText, parseJsonText, serializeTable } from "../lib/engine";
import type { FileFormat, TransformOp } from "../lib/types";

type WorkerRequest =
  | { id: number; type: "parse"; text: string; format: FileFormat; customPiiRegex?: string }
  | { id: number; type: "detect"; columns: string[]; rows: string[][]; customPiiRegex?: string }
  | { id: number; type: "apply"; columns: string[]; rows: string[][]; op: TransformOp; params: Record<string, unknown>; customPiiRegex?: string }
  | { id: number; type: "export"; columns: string[]; rows: string[][]; format: FileFormat; delimiter?: string; protectFormulas?: boolean };

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  const t0 = performance.now();
  try {
    if (req.type === "parse") {
      if (req.format === "csv" || req.format === "tsv") {
        const parsed = parseCsvText(req.text, req.format === "tsv" ? "\t" : undefined);
        const problems = detectProblems(parsed, req.customPiiRegex);
        self.postMessage({ id: req.id, ok: true, result: { ...parsed, problems, durationMs: Math.round(performance.now() - t0) } });
      } else {
        const parsed = parseJsonText(req.text, req.format === "jsonl");
        const problems = detectProblems({ columns: parsed.columns, rows: parsed.rows }, req.customPiiRegex);
        self.postMessage({ id: req.id, ok: true, result: { ...parsed, delimiter: ",", problems, durationMs: Math.round(performance.now() - t0) } });
      }
      return;
    }
    if (req.type === "detect") {
      const problems = detectProblems({ columns: req.columns, rows: req.rows }, req.customPiiRegex);
      self.postMessage({ id: req.id, ok: true, result: { problems, durationMs: Math.round(performance.now() - t0) } });
      return;
    }
    if (req.type === "apply") {
      const applied = applyOp(req.columns, req.rows, req.op, req.params);
      const problems = detectProblems({ columns: req.columns, rows: applied.rows }, req.customPiiRegex);
      self.postMessage({ id: req.id, ok: true, result: { ...applied, problems, durationMs: Math.round(performance.now() - t0) } });
      return;
    }
    if (req.type === "export") {
      const out = serializeTable(req.columns, req.rows, req.format, {
        delimiter: req.delimiter,
        protectFormulas: req.protectFormulas,
      });
      self.postMessage({ id: req.id, ok: true, result: { ...out, durationMs: Math.round(performance.now() - t0) } });
    }
  } catch (err) {
    self.postMessage({ id: req.id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
