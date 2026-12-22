import { CheckCircle, Info, ShieldWarning, Warning, WarningCircle } from "@phosphor-icons/react";
import type { Severity } from "../lib/types";

export type BadgeTone = "ok" | "warn" | "err" | "info";

export function StatusBadge({ tone, label }: { tone: BadgeTone; label: string }) {
  const styles: Record<BadgeTone, { bg: string; fg: string; bd: string }> = {
    ok: { bg: "var(--ok-bg)", fg: "var(--ok-fg)", bd: "var(--ok-bd)" },
    warn: { bg: "var(--warn-bg)", fg: "var(--warn-fg)", bd: "var(--warn-bd)" },
    err: { bg: "var(--err-bg)", fg: "var(--err-fg)", bd: "var(--err-bd)" },
    info: { bg: "var(--info-bg)", fg: "var(--info-fg)", bd: "var(--info-bd)" },
  };
  const s = styles[tone];
  const Icon = tone === "ok" ? CheckCircle : tone === "warn" ? Warning : tone === "err" ? WarningCircle : Info;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ backgroundColor: s.bg, color: s.fg, border: `1px solid ${s.bd}`, borderRadius: 2 }}
    >
      <Icon size={12} weight="bold" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  if (severity === "high") {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap"
        style={{ backgroundColor: "var(--err-bg)", color: "var(--err-fg)", border: "1px solid var(--err-bd)", borderRadius: 2 }}
      >
        <ShieldWarning size={12} weight="bold" aria-hidden="true" />
        <span>High</span>
      </span>
    );
  }
  if (severity === "medium") return <StatusBadge tone="warn" label="Medium" />;
  return <StatusBadge tone="info" label="Low" />;
}
