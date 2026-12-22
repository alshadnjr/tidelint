import {
  ArrowDown,
  ArrowUp,
  ArrowsDownUp,
  LockSimple,
  ShieldWarning,
  Warning,
} from "@phosphor-icons/react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useMemo, useRef, useState } from "react";
import { isFormulaRisk, maskValue } from "../lib/engine";
import type { MaskStrategy } from "../lib/types";

export interface VirtualDataGridProps {
  columns: string[];
  rows: string[][];
  compareRows?: string[][] | null;
  maskPii: boolean;
  maskStrategy?: MaskStrategy;
  customPiiRegex?: string;
  changedOnly?: boolean;
  activeRowIndex?: number;
  onSelectRow?: (index: number) => void;
  height?: number;
  globalFilter?: string;
  compact?: boolean;
}

export function VirtualDataGrid({
  columns,
  rows,
  compareRows = null,
  maskPii,
  maskStrategy = "partial",
  customPiiRegex,
  changedOnly = false,
  activeRowIndex = 0,
  onSelectRow,
  height = 520,
  globalFilter = "",
  compact = false,
}: VirtualDataGridProps) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const indexedRows = useMemo(() => {
    const out: { idx: number; cells: string[]; base?: string[] }[] = [];
    for (let i = 0; i < rows.length; i++) {
      const cells = rows[i];
      const base = compareRows?.[i];
      if (changedOnly && compareRows) {
        const diff = !base || cells.some((v, ci) => v !== (base[ci] ?? ""));
        if (!diff) continue;
      }
      out.push({ idx: i, cells, base });
    }
    return out;
  }, [rows, compareRows, changedOnly]);

  const colDefs = useMemo<ColumnDef<{ idx: number; cells: string[]; base?: string[] }>[]>(() => {
    const rowNumCol: ColumnDef<{ idx: number; cells: string[]; base?: string[] }> = {
      id: "_row_num",
      header: () => <span className="font-mono">#</span>,
      accessorFn: (r) => r.idx + 1,
      size: 64,
      cell: (info) => (
        <span className="font-mono text-xs" style={{ color: "var(--tl-text-muted)" }}>
          {info.getValue<number>()}
        </span>
      ),
    };
    const dataCols = columns.map<ColumnDef<{ idx: number; cells: string[]; base?: string[] }>>((cname, ci) => ({
      id: `col_${ci}`,
      header: cname,
      accessorFn: (r) => r.cells[ci] ?? "",
      size: Math.max(140, Math.min(260, cname.length * 10 + 70)),
      cell: ({ row }) => {
        const raw = row.original.cells[ci] ?? "";
        const prev = row.original.base?.[ci];
        const isChanged = prev !== undefined && prev !== raw;
        const pii = raw ? maskValue(raw, maskStrategy, customPiiRegex) : { value: raw, matched: [] };
        const hasPii = pii.matched.length > 0 && pii.value !== raw;
        const formula = isFormulaRisk(raw);
        const display = maskPii && hasPii ? pii.value : raw;

        let cellClass = "flex items-center gap-1.5 h-full px-2.5 truncate";
        if (formula) cellClass += " tl-cell-problem";
        else if (hasPii && !maskPii) cellClass += " tl-cell-warn";
        else if (isChanged) cellClass += " tl-cell-changed";

        return (
          <div className={cellClass} title={display || undefined}>
            {formula && (
              <span className="shrink-0 inline-flex items-center" style={{ color: "var(--tl-err-fg)" }} title="Spreadsheet formula risk">
                <Warning size={13} weight="bold" aria-label="Formula risk" />
              </span>
            )}
            {hasPii && maskPii && (
              <span className="shrink-0 inline-flex items-center" style={{ color: "var(--tl-chip-text)" }} title="Personal data masked">
                <LockSimple size={12} weight="bold" aria-label="Masked personal data" />
              </span>
            )}
            {hasPii && !maskPii && (
              <span className="shrink-0 inline-flex items-center" style={{ color: "var(--tl-warn-fg)" }} title="Unmasked personal data">
                <ShieldWarning size={13} weight="bold" aria-label="Unmasked personal data" />
              </span>
            )}
            <span className="truncate font-mono text-[13px]">{display || <span style={{ color: "var(--tl-text-muted)" }}>—</span>}</span>
          </div>
        );
      },
    }));
    return [rowNumCol, ...dataCols];
  }, [columns, maskPii, maskStrategy, customPiiRegex]);

  const table = useReactTable({
    data: indexedRows,
    columns: colDefs,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, _colId, filterValue) => {
      const q = String(filterValue || "").toLowerCase();
      if (!q) return true;
      return row.original.cells.some((c) => c.toLowerCase().includes(q));
    },
  });

  const tableRows = table.getRowModel().rows;
  const rowHeight = compact ? 34 : 38;
  const virtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 16,
  });

  const totalWidth = table.getTotalSize();

  if (tableRows.length === 0) {
    return (
      <div
        className="tl-card flex flex-col items-center justify-center p-8 text-center"
        style={{ minHeight: Math.min(height, 240) }}
      >
        <p className="text-sm font-medium" style={{ color: "var(--tl-text)" }}>
          {changedOnly ? "No changed cells yet." : "No matching rows."}
        </p>
        <p className="text-xs mt-1" style={{ color: "var(--tl-text-muted)" }}>
          {changedOnly ? "Apply a fix from the right pane to inspect cell changes." : "Try clearing your search or filter."}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="tl-card overflow-auto relative"
      style={{ height, width: "100%" }}
      role="region"
      aria-label="Data table"
      tabIndex={0}
    >
      <div role="grid" aria-label="Dataset preview" style={{ width: Math.max(totalWidth, 640), position: "relative" }}>
        {/* Sticky header */}
        <div role="rowgroup" className="sticky top-0 z-10">
        <div
          className="flex"
          role="row"
          style={{
            backgroundColor: "var(--tl-surface-subtle)",
            borderBottom: "1px solid var(--tl-border)",
            height: 36,
          }}
        >
          {table.getHeaderGroups().map((hg) =>
            hg.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              return (
                <button
                  key={header.id}
                  type="button"
                  role="columnheader"
                  onClick={header.column.getToggleSortingHandler()}
                  className="flex items-center justify-between gap-1 px-2.5 text-left text-xs font-medium shrink-0 select-none cursor-pointer"
                  style={{
                    width: header.getSize(),
                    borderRight: "1px solid var(--tl-border)",
                    color: "var(--tl-text)",
                    backgroundColor: "transparent",
                  }}
                >
                  <span className="truncate font-mono">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </span>
                  {header.id !== "_row_num" && (
                    <span className="shrink-0" style={{ color: "var(--tl-text-muted)" }} aria-hidden="true">
                      {sorted === "asc" ? <ArrowUp size={12} /> : sorted === "desc" ? <ArrowDown size={12} /> : <ArrowsDownUp size={12} />}
                    </span>
                  )}
                </button>
              );
            }),
          )}
        </div>
        </div>

        {/* Virtualized rows */}
        <div role="rowgroup" style={{ height: virtualizer.getTotalSize(), position: "relative" }}>
          {virtualizer.getVirtualItems().map((vRow) => {
            const row = tableRows[vRow.index];
            const isSelected = vRow.index === activeRowIndex;
            return (
              <div
                key={row.id}
                role="row"
                aria-selected={isSelected}
                onClick={() => onSelectRow?.(vRow.index)}
                className="flex absolute left-0 right-0 cursor-pointer"
                style={{
                  top: 0,
                  height: rowHeight,
                  transform: `translateY(${vRow.start}px)`,
                  borderBottom: "1px solid var(--tl-border)",
                  backgroundColor: isSelected ? "var(--tl-chip-bg)" : "var(--tl-surface)",
                }}
              >
                {row.getVisibleCells().map((cell) => (
                  <div
                    key={cell.id}
                    role="gridcell"
                    className="shrink-0 overflow-hidden"
                    style={{
                      width: cell.column.getSize(),
                      borderRight: "1px solid var(--tl-border)",
                      height: rowHeight,
                    }}
                  >
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
