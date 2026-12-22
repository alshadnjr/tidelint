import { Command, Keyboard, MagnifyingGlass, X } from "@phosphor-icons/react";
import { useEffect, useMemo, useRef, useState } from "react";

export interface PaletteAction {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) => a.label.toLowerCase().includes(q) || a.group.toLowerCase().includes(q));
  }, [actions, query]);

  if (!open) return null;

  return (
    <div
      className="tl-modal-backdrop fixed inset-0 z-50 flex items-start justify-center pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="tl-card w-full max-w-lg overflow-hidden tl-reveal"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
          else if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, Math.max(0, filtered.length - 1)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && filtered[active]) {
            e.preventDefault();
            filtered[active].run();
            onClose();
          }
        }}
      >
        <div className="tl-pane-header flex items-center gap-2 px-3 py-2.5">
          <MagnifyingGlass size={16} style={{ color: "var(--brand-ink)" }} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); }}
            placeholder="Type a command or page..."
            aria-label="Search commands"
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: "var(--text)" }}
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 cursor-pointer"
            style={{ color: "var(--text)" }}
          >
            <X size={16} />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5" role="listbox">
          {filtered.length === 0 ? (
            <p className="p-4 text-center text-sm" style={{ color: "var(--text-muted)" }}>
              No matching commands.
            </p>
          ) : (
            filtered.map((a, i) => {
              const isSelected = i === active;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => { a.run(); onClose(); }}
                  onMouseEnter={() => setActive(i)}
                  className="flex w-full items-center justify-between px-3 py-2 text-left text-sm cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? "var(--brand-soft)" : "transparent",
                    color: isSelected ? "var(--text-on-brand)" : "var(--text)",
                    borderLeft: isSelected ? "2px solid var(--text-on-brand)" : "2px solid transparent",
                    borderRadius: 2,
                  }}
                >
                  <span className="flex items-center gap-2">
                    <Command size={13} aria-hidden="true" />
                    <span className={isSelected ? "font-medium" : undefined}>{a.label}</span>
                    <span className="text-xs" style={{ color: isSelected ? "var(--text-on-brand)" : "var(--text-muted)" }}>
                      {a.group}
                    </span>
                  </span>
                  {a.shortcut && (
                    <kbd
                      className="font-mono text-xs px-1.5 py-0.5"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--text)",
                        border: "1px solid var(--border)",
                        borderRadius: 2,
                      }}
                    >
                      {a.shortcut}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const rows = [
    ["Cmd / Ctrl + K", "Open command palette"],
    ["?", "Show keyboard shortcuts"],
    ["j / k", "Move down / up rows in the data grid"],
    ["Cmd / Ctrl + Z", "Undo last fix"],
    ["Cmd / Ctrl + Shift + Z", "Redo fix"],
    ["Esc", "Close active dialog"],
  ];
  return (
    <div
      className="tl-modal-backdrop fixed inset-0 z-50 flex items-center justify-center px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      onClick={onClose}
    >
      <div className="tl-card w-full max-w-md overflow-hidden tl-reveal" onClick={(e) => e.stopPropagation()}>
        <div className="tl-pane-header flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2 font-semibold text-base">
            <Keyboard size={18} aria-hidden="true" />
            <span>Keyboard shortcuts</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close shortcuts dialog" className="p-1 cursor-pointer">
            <X size={16} />
          </button>
        </div>
        <ul className="px-5 py-2 divide-y" style={{ borderColor: "var(--border)" }}>
          {rows.map(([keys, desc]) => (
            <li key={keys} className="flex items-center justify-between py-2.5 text-sm">
              <span style={{ color: "var(--text-muted)" }}>{desc}</span>
              <kbd
                className="font-mono text-xs px-2 py-0.5"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  color: "var(--text)",
                  border: "1px solid var(--border)",
                  borderRadius: 2,
                }}
              >
                {keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
