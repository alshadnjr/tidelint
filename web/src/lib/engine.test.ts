import { describe, expect, it } from "vitest";
import {
  SAMPLE_DATASET,
  applyOp,
  detectProblems,
  isFormulaRisk,
  luhnValid,
  maskValue,
  neutralizeCell,
  parseCsvText,
  parseDateToIso,
  parseJsonText,
  serializeTable,
} from "./engine";

describe("Tidelint frontend engine", () => {
  it("detects all problem classes on the synthetic sample dataset", () => {
    const probs = detectProblems(SAMPLE_DATASET);
    const ids = new Set(probs.map((p) => p.id));
    expect(ids.has("pii")).toBe(true);
    expect(ids.has("formula_injection")).toBe(true);
    expect(ids.has("duplicate_rows")).toBe(true);
    expect(ids.has("mixed_dates")).toBe(true);
    expect(ids.has("messy_numbers")).toBe(true);
    expect(ids.has("messy_booleans")).toBe(true);
    expect(ids.has("whitespace_case")).toBe(true);
    expect(ids.has("null_sentinels")).toBe(true);
    expect(ids.has("empty_rows")).toBe(true);
    expect(ids.has("invalid_email")).toBe(true);
  });

  it("masks PII with partial, redact, and hash strategies", () => {
    expect(luhnValid("4532015112830366")).toBe(true);
    expect(luhnValid("4532015112830367")).toBe(false);
    expect(maskValue("alice@example.com", "partial").value).toBe("a***@example.com");
    expect(maskValue("alice@example.com", "redact").value).toBe("[REDACTED:email]");
    expect(maskValue("alice@example.com", "hash").value.startsWith("hash:")).toBe(true);
    expect(maskValue("2026-03-14", "partial").matched).toEqual([]);
  });

  it("protects CSV exports against formula injection without breaking negatives", () => {
    expect(isFormulaRisk("=CMD|calc")).toBe(true);
    expect(isFormulaRisk("-42.50")).toBe(false);
    expect(neutralizeCell("=1+1")).toBe("'=1+1");
    const out = serializeTable(["note"], [["=SUM(1,2)"]], "csv", { protectFormulas: true });
    expect(out.content).toContain("'=SUM(1,2)");
  });

  it("parses dates, CSV, JSON, and deduplicates cleanly", () => {
    expect(parseDateToIso("03/14/2026")).toBe("2026-03-14");
    expect(parseDateToIso("14-Mar-2026")).toBe("2026-03-14");
    const csv = parseCsvText("a,b\n1,\"hello, world\"\n1,\"hello, world\"\n");
    expect(csv.rows.length).toBe(2);
    const ded = applyOp(csv.columns, csv.rows, "dedupe");
    expect(ded.rows.length).toBe(1);
    expect(ded.rowsRemoved).toBe(1);

    const js = parseJsonText('[{"id":1,"name":"A"}]', false);
    expect(js.columns).toEqual(["id", "name"]);
    expect(js.rows).toEqual([["1", "A"]]);
  });
});
