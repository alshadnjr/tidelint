import type {
  FileFormat,
  MaskStrategy,
  ProblemGroup,
  Recipe,
  SampleChange,
  TableState,
  TransformOp,
  TransformStep,
} from "./types";

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const EMAIL_FULL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /(?<![A-Za-z0-9_])(?:\+\d{1,3}[\s.-]?)?(?:\(?\d{2,4}\)?[\s.-])?\d{3,5}[\s.-]?\d{4,6}(?![A-Za-z0-9_])/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const CC_RE = /\b(?:\d[ -]?){13,19}\b/g;
const IBAN_RE = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g;
const IPV4_RE = /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;
const AADHAAR_RE = /\b\d{4}\s\d{4}\s\d{4}\b/g;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NUMERIC_RE = /^[+-]?\d+(?:[.,]\d+)?$/;
const CURRENCY_RE = /^[\s$€£₹¥]*([+-]?\d{1,3}(?:,\d{3})*(?:\.\d+)?|[+-]?\d+(?:\.\d+)?)\s*$/;
const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];
const NULL_SENTINELS = new Set(["n/a", "na", "null", "none", "nil", "-", "--", "nan", "#n/a", "undefined"]);
const TRUE_VALS = new Set(["true", "yes", "y", "1", "on", "checked", "t"]);
const FALSE_VALS = new Set(["false", "no", "n", "0", "off", "unchecked", "f"]);
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

export function luhnValid(digits: string): boolean {
  if (digits.length < 13 || digits.length > 19 || !/^\d+$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = digits.charCodeAt(digits.length - 1 - i) - 48;
    if (i % 2 === 1) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

export function isFormulaRisk(value: string): boolean {
  if (!value || !FORMULA_PREFIXES.includes(value[0])) return false;
  if ((value[0] === "-" || value[0] === "+") && NUMERIC_RE.test(value)) return false;
  return true;
}

export function neutralizeCell(value: string): string {
  return isFormulaRisk(value) ? "'" + value : value;
}

export function normalizeCell(value: string, targetCase?: string): string {
  let s = value
    .normalize("NFC")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (targetCase === "lower") s = s.toLowerCase();
  else if (targetCase === "upper") s = s.toUpperCase();
  else if (targetCase === "title") s = s.replace(/\b\w/g, (c) => c.toUpperCase());
  return s;
}

export function parseDateToIso(value: string, dayfirst = false): string | null {
  const s = value.trim();
  if (!s) return null;
  if (ISO_DATE_RE.test(s)) return s;
  const isoSlash = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})$/.exec(s);
  if (isoSlash) {
    const [, y, m, d] = isoSlash;
    const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
    if (dt.getUTCMonth() === Number(m) - 1 && dt.getUTCDate() === Number(d)) {
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    return null;
  }
  const slash = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (slash) {
    const a = Number(slash[1]);
    const b = Number(slash[2]);
    const y = Number(slash[3]);
    let m: number;
    let d: number;
    if (a > 12 && b <= 12) { d = a; m = b; }
    else if (b > 12 && a <= 12) { m = a; d = b; }
    else { d = dayfirst ? a : b; m = dayfirst ? b : a; }
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d) {
      return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
    return null;
  }
  const dMonY = /^(\d{1,2})[\s-]+([A-Za-z]+)[\s-]+(\d{4})$/.exec(s);
  if (dMonY) {
    const m = MONTHS[dMonY[2].toLowerCase()];
    const d = Number(dMonY[1]);
    const y = Number(dMonY[3]);
    if (m) return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  const monDY = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(s);
  if (monDY) {
    const m = MONTHS[monDY[1].toLowerCase()];
    const d = Number(monDY[2]);
    const y = Number(monDY[3]);
    if (m) return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }
  return null;
}

function quickHash(input: string): string {
  // Deterministic non-cryptographic display hash for fast Web Worker masking
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(2, "0").slice(0, 2);
}

function maskToken(value: string, type: string, strategy: MaskStrategy): string {
  if (strategy === "redact") return `[REDACTED:${type}]`;
  if (strategy === "hash") return `hash:${quickHash(value)}`;
  if (type === "email" && value.includes("@")) {
    const [local, domain] = value.split("@", 2);
    return `${local.slice(0, 1)}***@${domain}`;
  }
  if (type === "ssn") return `***-**-${value.slice(-4)}`;
  if (type === "credit_card") return `**** **** **** ${value.replace(/\D/g, "").slice(-4)}`;
  if (type === "aadhaar_like") return `**** **** ${value.slice(-4)}`;
  if (type === "iban") return `${value.slice(0, 4)}****${value.slice(-4)}`;
  if (type === "ipv4") {
    const parts = value.split(".");
    return `${parts[0]}.${parts[1]}.***.***`;
  }
  const digits = value.replace(/\D/g, "");
  return `${"*".repeat(Math.max(3, digits.length - 4))}${digits.slice(-4)}`;
}

export function maskValue(
  text: string,
  strategy: MaskStrategy = "partial",
  customRegex?: string,
): { value: string; matched: string[] } {
  if (!text) return { value: text, matched: [] };
  let out = text;
  const matched: string[] = [];

  if (EMAIL_RE.test(out)) {
    matched.push("email");
    EMAIL_RE.lastIndex = 0;
    out = out.replace(EMAIL_RE, (m) => maskToken(m, "email", strategy));
  }
  EMAIL_RE.lastIndex = 0;

  if (SSN_RE.test(out)) {
    matched.push("ssn");
    SSN_RE.lastIndex = 0;
    out = out.replace(SSN_RE, (m) => maskToken(m, "ssn", strategy));
  }
  SSN_RE.lastIndex = 0;

  let ccHit = false;
  out = out.replace(CC_RE, (m) => {
    const d = m.replace(/\D/g, "");
    if (luhnValid(d)) {
      ccHit = true;
      return maskToken(m, "credit_card", strategy);
    }
    return m;
  });
  CC_RE.lastIndex = 0;
  if (ccHit) matched.push("credit_card");

  if (AADHAAR_RE.test(out)) {
    matched.push("aadhaar_like");
    AADHAAR_RE.lastIndex = 0;
    out = out.replace(AADHAAR_RE, (m) => maskToken(m, "aadhaar_like", strategy));
  }
  AADHAAR_RE.lastIndex = 0;

  if (IBAN_RE.test(out)) {
    matched.push("iban");
    IBAN_RE.lastIndex = 0;
    out = out.replace(IBAN_RE, (m) => maskToken(m, "iban", strategy));
  }
  IBAN_RE.lastIndex = 0;

  if (IPV4_RE.test(out)) {
    matched.push("ipv4");
    IPV4_RE.lastIndex = 0;
    out = out.replace(IPV4_RE, (m) => maskToken(m, "ipv4", strategy));
  }
  IPV4_RE.lastIndex = 0;

  let phoneHit = false;
  out = out.replace(PHONE_RE, (m) => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(m.trim())) return m;
    const digits = m.replace(/\D/g, "");
    if (digits.length >= 10 && digits.length <= 15) {
      phoneHit = true;
      return maskToken(m, "phone", strategy);
    }
    return m;
  });
  PHONE_RE.lastIndex = 0;
  if (phoneHit) matched.push("phone");

  if (customRegex && customRegex.length <= 200) {
    try {
      const cre = new RegExp(customRegex, "g");
      if (cre.test(out)) {
        matched.push("custom");
        cre.lastIndex = 0;
        out = out.replace(cre, (m) => maskToken(m, "custom", strategy));
      }
    } catch {
      // Ignore invalid user regex during preview
    }
  }

  return { value: out, matched };
}

export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 5).join("\n");
  const candidates = [",", ";", "\t", "|"];
  let best = ",";
  let bestCount = -1;
  for (const c of candidates) {
    const count = sample.split(c).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = c;
    }
  }
  return best;
}

export function parseCsvText(text: string, delimiter?: string): { columns: string[]; rows: string[][]; delimiter: string; warnings: string[] } {
  const clean = text.startsWith("\ufeff") ? text.slice(1) : text;
  const delim = delimiter || detectDelimiter(clean);
  const allRows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      allRows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    allRows.push(row);
  }
  if (allRows.length === 0) {
    throw new Error("The file is empty or has no header row.");
  }
  const warnings: string[] = [];
  const seen = new Map<string, number>();
  const columns = allRows[0].map((h, idx) => {
    let name = h.trim();
    if (!name) {
      name = `column_${idx + 1}`;
      warnings.push(`Empty header at column ${idx + 1} renamed to '${name}'.`);
    }
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    if (count > 1) {
      const unique = `${name}_${count}`;
      warnings.push(`Duplicate header '${name}' renamed to '${unique}'.`);
      return unique;
    }
    return name;
  });

  const ncols = columns.length;
  let ragged = 0;
  const rows: string[][] = [];
  for (let i = 1; i < allRows.length; i++) {
    const r = allRows[i];
    if (r.length === 1 && r[0] === "" && i === allRows.length - 1) continue;
    if (r.length !== ncols && !(r.length === 1 && r[0] === "")) ragged++;
    if (r.length < ncols) rows.push([...r, ...Array<string>(ncols - r.length).fill("")]);
    else if (r.length > ncols) rows.push(r.slice(0, ncols));
    else rows.push(r);
  }
  if (ragged > 0) {
    warnings.push(`${ragged} row(s) had a different column count and were padded or trimmed.`);
  }
  return { columns, rows, delimiter: delim, warnings };
}

export function parseJsonText(text: string, isJsonl: boolean): { columns: string[]; rows: string[][]; warnings: string[] } {
  const warnings: string[] = [];
  let records: Record<string, unknown>[] = [];
  if (isJsonl) {
    let bad = 0;
    for (const line of text.split(/\r?\n/)) {
      const t = line.trim();
      if (!t) continue;
      try {
        const parsed = JSON.parse(t);
        records.push(parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { value: parsed });
      } catch {
        bad++;
      }
    }
    if (bad > 0) warnings.push(`Skipped ${bad} malformed JSONL line(s).`);
    if (records.length === 0) throw new Error("JSONL file contained no valid JSON records.");
  } else {
    let obj: unknown;
    try {
      obj = JSON.parse(text);
    } catch (e) {
      throw new Error(`Invalid JSON: ${e instanceof Error ? e.message : "parse error"}`);
    }
    if (Array.isArray(obj)) {
      records = obj.map((x) => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : { value: x }));
    } else if (obj && typeof obj === "object") {
      const recObj = obj as Record<string, unknown>;
      const listKey = Object.keys(recObj).find((k) => Array.isArray(recObj[k]));
      if (listKey) {
        const arr = recObj[listKey] as unknown[];
        records = arr.map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : { value: x }));
        warnings.push(`Extracted ${records.length} rows from JSON property '${listKey}'.`);
      } else {
        records = [recObj];
      }
    } else {
      throw new Error("JSON must be an array of objects or an object.");
    }
  }
  if (records.length === 0) throw new Error("JSON dataset contains zero rows.");
  const cols: string[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    for (const k of Object.keys(r)) {
      if (!seen.has(k)) {
        seen.add(k);
        cols.push(k);
      }
    }
  }
  const rows = records.map((r) =>
    cols.map((c) => {
      const v = r[c];
      if (v === null || v === undefined) return "";
      if (typeof v === "object") return JSON.stringify(v);
      return String(v);
    }),
  );
  return { columns: cols, rows, warnings };
}

export function detectProblems(table: Pick<TableState, "columns" | "rows">, customPiiRegex?: string): ProblemGroup[] {
  const problems: ProblemGroup[] = [];
  const { columns, rows } = table;
  const ncols = columns.length;
  const MAX_SAMPLES = 5;

  // 1. PII
  let piiCount = 0;
  const piiCols = new Set<string>();
  const piiTypes = new Set<string>();
  const piiSamples: SampleChange[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (let c = 0; c < ncols; c++) {
      const val = row[c];
      if (!val) continue;
      const { value: masked, matched } = maskValue(val, "partial", customPiiRegex);
      if (matched.length > 0 && masked !== val) {
        piiCount++;
        piiCols.add(columns[c]);
        matched.forEach((m) => piiTypes.add(m));
        if (piiSamples.length < MAX_SAMPLES) {
          piiSamples.push({ row: r + 1, column: columns[c], before: val, after: masked });
        }
      }
    }
  }
  if (piiCount > 0) {
    problems.push({
      id: "pii",
      type: "pii",
      label: "Personal data (PII)",
      severity: "high",
      count: piiCount,
      columns: [...piiCols].sort(),
      description: `Detected ${[...piiTypes].sort().join(", ")} values. Mask before sharing externally.`,
      suggested_op: "mask_pii",
      suggested_params: { strategy: "partial" },
      samples: piiSamples,
    });
  }

  // 2. Formula injection
  let fCount = 0;
  const fCols = new Set<string>();
  const fSamples: SampleChange[] = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < ncols; c++) {
      const val = rows[r][c];
      if (isFormulaRisk(val)) {
        fCount++;
        fCols.add(columns[c]);
        if (fSamples.length < MAX_SAMPLES) {
          fSamples.push({ row: r + 1, column: columns[c], before: val, after: neutralizeCell(val) });
        }
      }
    }
  }
  if (fCount > 0) {
    problems.push({
      id: "formula_injection",
      type: "formula_injection",
      label: "Spreadsheet formula risk",
      severity: "high",
      count: fCount,
      columns: [...fCols].sort(),
      description: "Cells starting with =, +, -, @, tab, or CR can execute formulas in Excel or Sheets.",
      suggested_op: "neutralize_formulas",
      suggested_params: {},
      samples: fSamples,
    });
  }

  // 3. Duplicate rows
  const seenRows = new Set<string>();
  let dupCount = 0;
  const dupSamples: SampleChange[] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (!row.some((cell) => cell.trim() !== "")) continue;
    const key = row.map((cell) => cell.trim().toLowerCase()).join("\x1f");
    if (seenRows.has(key)) {
      dupCount++;
      if (dupSamples.length < MAX_SAMPLES) {
        dupSamples.push({ row: r + 1, column: "row", before: row.slice(0, 3).join(" | ").slice(0, 80), after: "[removed duplicate]" });
      }
    } else {
      seenRows.add(key);
    }
  }
  if (dupCount > 0) {
    problems.push({
      id: "duplicate_rows",
      type: "duplicate_rows",
      label: "Duplicate rows",
      severity: "medium",
      count: dupCount,
      columns: [...columns],
      description: "Exact duplicate rows (case-insensitive after trimming whitespace).",
      suggested_op: "dedupe",
      suggested_params: { keep: "first", case_insensitive: true },
      samples: dupSamples,
    });
  }

  // 4. Mixed date formats
  let dCount = 0;
  const dCols: string[] = [];
  const dSamples: SampleChange[] = [];
  for (let c = 0; c < ncols; c++) {
    const cname = columns[c];
    const looksDateName = /date|joined|created|updated|dob|birth|time/i.test(cname);
    if (!looksDateName) {
      const nonEmpty = rows.slice(0, 200).map((r) => r[c]).filter((v) => v.trim());
      if (nonEmpty.length < 3) continue;
      const hits = nonEmpty.filter((v) => parseDateToIso(v) !== null).length;
      if (hits / nonEmpty.length < 0.6) continue;
    }
    let ch = 0;
    for (let r = 0; r < rows.length; r++) {
      const val = rows[r][c];
      const iso = parseDateToIso(val);
      if (iso && iso !== val) {
        ch++;
        if (dSamples.length < MAX_SAMPLES) dSamples.push({ row: r + 1, column: cname, before: val, after: iso });
      }
    }
    if (ch > 0) { dCount += ch; dCols.push(cname); }
  }
  if (dCount > 0) {
    problems.push({
      id: "mixed_dates",
      type: "mixed_dates",
      label: "Mixed date formats",
      severity: "medium",
      count: dCount,
      columns: dCols,
      description: "Dates not yet standardized to ISO-8601 (YYYY-MM-DD).",
      suggested_op: "fix_dates",
      suggested_params: { columns: dCols, dayfirst: false },
      samples: dSamples,
    });
  }

  // 5. Formatted numbers / currency
  let nCount = 0;
  const nCols: string[] = [];
  const nSamples: SampleChange[] = [];
  for (let c = 0; c < ncols; c++) {
    let ch = 0;
    for (let r = 0; r < rows.length; r++) {
      const val = rows[r][c];
      if (!val || !/[$€£₹¥,]/.test(val)) continue;
      const m = CURRENCY_RE.exec(val);
      if (m) {
        const cleaned = m[1].replace(/,/g, "");
        if (cleaned !== val) {
          ch++;
          if (nSamples.length < MAX_SAMPLES) nSamples.push({ row: r + 1, column: columns[c], before: val, after: cleaned });
        }
      }
    }
    if (ch > 0) { nCount += ch; nCols.push(columns[c]); }
  }
  if (nCount > 0) {
    problems.push({
      id: "messy_numbers",
      type: "messy_numbers",
      label: "Formatted numbers / currency",
      severity: "medium",
      count: nCount,
      columns: nCols,
      description: "Numeric values containing currency symbols or thousands separators.",
      suggested_op: "fix_numbers",
      suggested_params: { columns: nCols },
      samples: nSamples,
    });
  }

  // 6. Booleans
  let bCount = 0;
  const bCols: string[] = [];
  const bSamples: SampleChange[] = [];
  for (let c = 0; c < ncols; c++) {
    const sampleVals = rows.slice(0, 200).map((r) => r[c].trim().toLowerCase()).filter(Boolean);
    if (sampleVals.length < 3) continue;
    const hits = sampleVals.filter((v) => TRUE_VALS.has(v) || FALSE_VALS.has(v)).length;
    const uniq = new Set(sampleVals);
    if (hits / sampleVals.length < 0.8 || (uniq.size <= 2 && [...uniq].every((x) => x === "true" || x === "false"))) continue;
    let ch = 0;
    for (let r = 0; r < rows.length; r++) {
      const val = rows[r][c];
      const low = val.trim().toLowerCase();
      const target = TRUE_VALS.has(low) ? "true" : FALSE_VALS.has(low) ? "false" : null;
      if (target && val !== target) {
        ch++;
        if (bSamples.length < MAX_SAMPLES) bSamples.push({ row: r + 1, column: columns[c], before: val, after: target });
      }
    }
    if (ch > 0) { bCount += ch; bCols.push(columns[c]); }
  }
  if (bCount > 0) {
    problems.push({
      id: "messy_booleans",
      type: "messy_booleans",
      label: "Inconsistent booleans",
      severity: "low",
      count: bCount,
      columns: bCols,
      description: "Boolean values mixed across yes/no, Y/N, 1/0, or uppercase TRUE/FALSE.",
      suggested_op: "normalize_booleans",
      suggested_params: { columns: bCols },
      samples: bSamples,
    });
  }

  // 7. Whitespace & smart quotes
  let wCount = 0;
  const wCols = new Set<string>();
  const wSamples: SampleChange[] = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < ncols; c++) {
      const val = rows[r][c];
      if (!val) continue;
      const norm = normalizeCell(val);
      if (norm !== val) {
        wCount++;
        wCols.add(columns[c]);
        if (wSamples.length < MAX_SAMPLES) wSamples.push({ row: r + 1, column: columns[c], before: val, after: norm });
      }
    }
  }
  if (wCount > 0) {
    problems.push({
      id: "whitespace_case",
      type: "whitespace_case",
      label: "Whitespace & smart quotes",
      severity: "low",
      count: wCount,
      columns: [...wCols].sort(),
      description: "Leading/trailing spaces, double spaces, non-breaking spaces, or curly quotes.",
      suggested_op: "trim_normalize",
      suggested_params: {},
      samples: wSamples,
    });
  }

  // 8. Null sentinels
  let nullCount = 0;
  const nullCols = new Set<string>();
  const nullSamples: SampleChange[] = [];
  for (let r = 0; r < rows.length; r++) {
    for (let c = 0; c < ncols; c++) {
      const val = rows[r][c];
      if (val !== "" && NULL_SENTINELS.has(val.trim().toLowerCase())) {
        nullCount++;
        nullCols.add(columns[c]);
        if (nullSamples.length < MAX_SAMPLES) nullSamples.push({ row: r + 1, column: columns[c], before: val, after: "" });
      }
    }
  }
  if (nullCount > 0) {
    problems.push({
      id: "null_sentinels",
      type: "null_sentinels",
      label: "Placeholder null values",
      severity: "low",
      count: nullCount,
      columns: [...nullCols].sort(),
      description: "Mixed missing-value strings such as N/A, null, none, or dash.",
      suggested_op: "normalize_nulls",
      suggested_params: {},
      samples: nullSamples,
    });
  }

  // 9. Empty rows
  let eCount = 0;
  const eSamples: SampleChange[] = [];
  for (let r = 0; r < rows.length; r++) {
    if (!rows[r].some((v) => v.trim() !== "")) {
      eCount++;
      if (eSamples.length < MAX_SAMPLES) eSamples.push({ row: r + 1, column: "row", before: "[blank row]", after: "[removed]" });
    }
  }
  if (eCount > 0) {
    problems.push({
      id: "empty_rows",
      type: "empty_rows",
      label: "Blank rows",
      severity: "low",
      count: eCount,
      columns: [],
      description: "Rows containing only empty cells or whitespace.",
      suggested_op: "drop_empty_rows",
      suggested_params: {},
      samples: eSamples,
    });
  }

  // 10. Invalid email syntax
  let badEmail = 0;
  const badEmailCols: string[] = [];
  const badEmailSamples: SampleChange[] = [];
  for (let c = 0; c < ncols; c++) {
    if (!/email|mail/i.test(columns[c])) continue;
    let ch = 0;
    for (let r = 0; r < rows.length; r++) {
      const v = rows[r][c].trim();
      if (!v || NULL_SENTINELS.has(v.toLowerCase())) continue;
      if (v.includes("***") || v.startsWith("[REDACTED:") || v.startsWith("hash:")) continue;
      if (!EMAIL_FULL_RE.test(v)) {
        ch++;
        if (badEmailSamples.length < MAX_SAMPLES) {
          badEmailSamples.push({ row: r + 1, column: columns[c], before: v, after: "[needs manual review]" });
        }
      }
    }
    if (ch > 0) { badEmail += ch; badEmailCols.push(columns[c]); }
  }
  if (badEmail > 0) {
    problems.push({
      id: "invalid_email",
      type: "invalid_email",
      label: "Invalid email syntax",
      severity: "medium",
      count: badEmail,
      columns: badEmailCols,
      description: "Values in email column that do not match standard email syntax. Review manually.",
      suggested_op: "trim_normalize",
      suggested_params: { columns: badEmailCols },
      samples: badEmailSamples,
    });
  }

  return problems;
}

export function applyOp(
  columns: string[],
  rows: string[][],
  op: TransformOp,
  params: Record<string, unknown> = {},
): { rows: string[][]; cellsChanged: number; rowsRemoved: number } {
  const colSet = Array.isArray(params.columns) ? new Set(params.columns as string[]) : null;
  const idxs = colSet ? columns.map((c, i) => (colSet.has(c) ? i : -1)).filter((i) => i >= 0) : columns.map((_, i) => i);
  let cellsChanged = 0;

  if (op === "drop_empty_rows") {
    const next = rows.filter((r) => r.some((v) => v.trim() !== ""));
    return { rows: next, cellsChanged: 0, rowsRemoved: rows.length - next.length };
  }

  if (op === "dedupe") {
    const subset = Array.isArray(params.subset) ? new Set(params.subset as string[]) : null;
    const keyIdxs = subset ? columns.map((c, i) => (subset.has(c) ? i : -1)).filter((i) => i >= 0) : columns.map((_, i) => i);
    const keepLast = params.keep === "last";
    const ci = params.case_insensitive !== false;
    const seen = new Set<string>();
    const kept: string[][] = [];
    const list = keepLast ? [...rows].reverse() : rows;
    for (const r of list) {
      const k = keyIdxs.map((i) => (ci ? r[i].trim().toLowerCase() : r[i].trim())).join("\x1f");
      if (!seen.has(k)) {
        seen.add(k);
        kept.push(r);
      }
    }
    if (keepLast) kept.reverse();
    return { rows: kept, cellsChanged: 0, rowsRemoved: rows.length - kept.length };
  }

  const next = rows.map((r) => {
    const copy = r.slice();
    for (const i of idxs) {
      const v = copy[i];
      let nv = v;
      if (op === "trim_normalize") nv = normalizeCell(v, params.case as string | undefined);
      else if (op === "normalize_nulls") {
        if (v !== "" && NULL_SENTINELS.has(v.trim().toLowerCase())) nv = "";
      } else if (op === "fix_dates") {
        const iso = parseDateToIso(v, Boolean(params.dayfirst));
        if (iso) nv = iso;
      } else if (op === "fix_numbers") {
        const m = CURRENCY_RE.exec(v);
        if (m) nv = m[1].replace(/,/g, "");
      } else if (op === "normalize_booleans") {
        const low = v.trim().toLowerCase();
        if (TRUE_VALS.has(low)) nv = "true";
        else if (FALSE_VALS.has(low)) nv = "false";
      } else if (op === "mask_pii") {
        const res = maskValue(v, (params.strategy as MaskStrategy) || "partial", params.custom_regex as string | undefined);
        if (res.matched.length > 0) nv = res.value;
      } else if (op === "neutralize_formulas") {
        nv = neutralizeCell(v);
      }
      if (nv !== v) {
        copy[i] = nv;
        cellsChanged++;
      }
    }
    return copy;
  });

  return { rows: next, cellsChanged, rowsRemoved: 0 };
}

export function serializeTable(
  columns: string[],
  rows: string[][],
  format: FileFormat,
  opts: { delimiter?: string; protectFormulas?: boolean } = {},
): { content: string; mime: string; ext: string } {
  const protect = opts.protectFormulas !== false;
  const escCsv = (val: string, delim: string) => {
    const safe = protect ? neutralizeCell(val) : val;
    if (safe.includes(delim) || safe.includes('"') || safe.includes("\n") || safe.includes("\r")) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  if (format === "csv" || format === "tsv") {
    const d = opts.delimiter || (format === "tsv" ? "\t" : ",");
    const lines = [columns.map((c) => escCsv(c, d)).join(d)];
    for (const r of rows) lines.push(r.map((v) => escCsv(v, d)).join(d));
    return {
      content: lines.join("\n") + "\n",
      mime: format === "tsv" ? "text/tab-separated-values;charset=utf-8" : "text/csv;charset=utf-8",
      ext: format,
    };
  }
  const objs = rows.map((r) => {
    const o: Record<string, string> = {};
    columns.forEach((c, i) => { o[c] = r[i] ?? ""; });
    return o;
  });
  if (format === "json") {
    return { content: JSON.stringify(objs, null, 2), mime: "application/json", ext: "json" };
  }
  return { content: objs.map((o) => JSON.stringify(o)).join("\n") + "\n", mime: "application/x-ndjson", ext: "jsonl" };
}

export function buildCurl(steps: TransformStep[], outputFormat: FileFormat = "csv"): string {
  const payload = JSON.stringify(steps);
  return `curl -X POST http://127.0.0.1:8000/api/v1/transform \\
  -F "file=@your_file.csv" \\
  -F 'steps=${payload}' \\
  -F "output_format=${outputFormat}" \\
  -F "protect_formulas=true" \\
  -o cleaned_output.${outputFormat}`;
}

export const SAMPLE_DATASET: TableState = {
  filename: "sample_customers_synthetic.csv",
  format: "csv",
  encoding: "utf-8",
  delimiter: ",",
  isSample: true,
  sizeBytes: 1240,
  warnings: ["Synthetic sample data — no real customer records."],
  columns: ["customer_id", "full_name", "email", "phone", "joined_date", "amount_due", "active", "notes"],
  rows: [
    ["C-1001", "  Asha   Verma ", "asha.verma@example.com", "+91 98765 43210", "03/14/2026", "$1,250.50", "YES", "VIP account"],
    ["C-1002", "Rohan Mehta", "rohan.mehta@example.org", "415-555-0142", "2026-03-15", "€420.00", "true", "“Call back” Monday"],
    ["C-1001", "  Asha   Verma ", "asha.verma@example.com", "+91 98765 43210", "03/14/2026", "$1,250.50", "YES", "VIP account"],
    ["C-1003", "Priya Nair", "priya.nair@example.net", "+44 7700 900123", "14-Mar-2026", "₹8,900", "1", "SSN 123-45-6789 on file"],
    ["C-1004", "David Kim", "not-an-email", "N/A", "2026/03/16", "0", "no", "=CMD|' /C calc'!A0"],
    ["", "", "", "", "", "", "", ""],
    ["C-1005", "Maya   Patel", "maya@example.com", "212.555.0199", "March 17, 2026", "$99.99", "Y", "null"],
    ["C-1006", "Liam O\u2019Connor", "liam.oconnor@example.com", "+1 650 555 0118", "03/18/2026", "$2,400.00", "0", "IP 192.168.1.44"],
    ["C-1007", "Sofia Alvarez  ", "sofia.a@example.org", "98765-43219", "2026-03-19", "none", "FALSE", "Standard tier"],
    ["C-1008", "Noah Chen", "noah.chen@example.com", "555-019-2834", "2026-03-20", "$310.75", "yes", "Card 4532 0151 1283 0366"],
    ["C-1009", "  Hannah   Brooks", "hannah@example.co", "+91 91234 56789", "03/21/2026", "£150.25", "N", "Follow-up pending"],
    ["C-1010", "Arjun Rao", "arjun.rao@example.in", "808-555-0177", "21-Mar-2026", "$580.00", "True", "-"],
  ],
};

export const BUILTIN_RECIPES: Recipe[] = [
  {
    id: "builtin-clean-normalize",
    name: "Clean & Normalize",
    description: "Trim whitespace and smart quotes, standardize null placeholders, drop blank rows, and remove duplicates.",
    builtin: true,
    steps: [
      { op: "trim_normalize", params: {} },
      { op: "normalize_nulls", params: {} },
      { op: "drop_empty_rows", params: {} },
      { op: "dedupe", params: { keep: "first", case_insensitive: true } },
    ],
  },
  {
    id: "builtin-pii-safe",
    name: "PII Safe Share",
    description: "Mask emails, phones, SSNs, cards, IBANs, IPs, and Aadhaar-like numbers, then neutralize spreadsheet formulas.",
    builtin: true,
    steps: [
      { op: "mask_pii", params: { strategy: "partial" } },
      { op: "neutralize_formulas", params: {} },
    ],
  },
  {
    id: "builtin-finance-prep",
    name: "Finance Import Prep",
    description: "Normalize text, ISO-8601 dates, currency numbers, booleans, drop blanks/duplicates, and protect formulas.",
    builtin: true,
    steps: [
      { op: "trim_normalize", params: {} },
      { op: "normalize_nulls", params: {} },
      { op: "drop_empty_rows", params: {} },
      { op: "fix_dates", params: { dayfirst: false } },
      { op: "fix_numbers", params: {} },
      { op: "normalize_booleans", params: {} },
      { op: "dedupe", params: { keep: "first", case_insensitive: true } },
      { op: "neutralize_formulas", params: {} },
    ],
  },
];
