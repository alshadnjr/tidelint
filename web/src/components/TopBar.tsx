import { Command, Keyboard, List, Moon, Sun, X } from "@phosphor-icons/react";
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { BrandMark } from "./BrandMark";

const NAV_ITEMS = [
  { to: "/app", label: "App" },
  { to: "/recipes", label: "Recipes" },
  { to: "/api-docs", label: "API Docs" },
  { to: "/settings", label: "Settings" },
  { to: "/about", label: "About" },
];

export function TopBar({
  effectiveTheme,
  onToggleTheme,
  onOpenPalette,
  onOpenShortcuts,
}: {
  effectiveTheme: "light" | "dark";
  onToggleTheme: () => void;
  onOpenPalette: () => void;
  onOpenShortcuts: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header
      className="tl-band sticky top-0 z-30 w-full"
      style={{ borderBottom: "1px solid var(--text-on-brand)" }}
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 md:px-6">
        <NavLink
          to="/"
          className="flex items-center gap-2.5 text-base font-semibold"
          style={{ color: "var(--text-on-brand)" }}
        >
          <BrandMark size={24} />
          <span>Tidelint</span>
        </NavLink>

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className="px-3 py-1.5 text-sm font-medium"
              style={({ isActive }) => ({
                color: "var(--text-on-brand)",
                backgroundColor: isActive ? "var(--brand-soft)" : "transparent",
                borderTop: isActive ? "1px solid var(--text-on-brand)" : "1px solid transparent",
                borderLeft: isActive ? "1px solid var(--text-on-brand)" : "1px solid transparent",
                borderRight: isActive ? "1px solid var(--text-on-brand)" : "1px solid transparent",
                borderBottom: isActive ? "2px solid var(--text-on-brand)" : "2px solid transparent",
                borderRadius: 4,
              })}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenPalette}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--mark-fg)",
              color: "var(--text-on-brand)",
              border: "1px solid var(--text-on-brand)",
              borderRadius: 2,
            }}
            aria-label="Cmd+K: open command palette"
          >
            <Command size={13} aria-hidden="true" />
            <span>Cmd+K</span>
          </button>
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="hidden sm:inline-flex items-center justify-center h-8 w-8 cursor-pointer"
            style={{
              backgroundColor: "var(--mark-fg)",
              color: "var(--text-on-brand)",
              border: "1px solid var(--text-on-brand)",
              borderRadius: 4,
            }}
            aria-label="Keyboard shortcuts"
          >
            <Keyboard size={16} />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center justify-center h-8 w-8 cursor-pointer"
            style={{
              backgroundColor: "var(--mark-fg)",
              color: "var(--text-on-brand)",
              border: "1px solid var(--text-on-brand)",
              borderRadius: 4,
            }}
            aria-label={`Switch to ${effectiveTheme === "dark" ? "light" : "dark"} theme`}
          >
            {effectiveTheme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="md:hidden inline-flex items-center justify-center h-8 w-8 cursor-pointer"
            style={{
              backgroundColor: "var(--mark-fg)",
              color: "var(--text-on-brand)",
              border: "1px solid var(--text-on-brand)",
              borderRadius: 4,
            }}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={16} /> : <List size={16} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          className="md:hidden flex flex-col p-2 gap-1"
          style={{ borderTop: "1px solid var(--text-on-brand)", backgroundColor: "var(--brand)" }}
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              className="px-3 py-2 text-sm font-medium"
              style={({ isActive }) => ({
                color: "var(--text-on-brand)",
                backgroundColor: isActive ? "var(--brand-soft)" : "transparent",
                borderLeft: isActive ? "2px solid var(--text-on-brand)" : "2px solid transparent",
                borderRadius: 4,
              })}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
