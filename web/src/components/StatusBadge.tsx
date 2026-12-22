import { CheckCircle, Info, ShieldWarning, Warning, WarningCircle } from "@phosphor-icons/react";
import type { Severity } from "../lib/types";

export type BadgeTone = "ok" | "warn" | "err" | "info";

export function StatusBadge({ tone, label }: { tone: BadgeTone; label: string }) {
  const styles: Record<BadgeTone, { bg: string; fg: string; bd: string }> = {
    ok: { bg: "var(--tl-ok-bg)", fg: "var(--tl-ok-fg)", bd: "var(--tl-ok-bd)" },
    warn: { bg: "var(--tl-warn-bg)", fg: "var(--tl-warn-fg)", bd: "var(--tl-warn-bd)" },
    err: { bg: "var(--tl-err-bg)", fg: "var(--tl-err-fg)", bd: "var(--tl-err-bd)" },
    info: { bg: "var(--tl-info-bg)", fg: "var(--tl-info-fg)", bd: "var(--tl-info-bd)" },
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
        style={{ backgroundColor: "var(--tl-err-bg)", color: "var(--tl-err-fg)", border: "1px solid var(--tl-err-bd)", borderRadius: 2 }}
      >
        <ShieldWarning size={12} weight="bold" aria-hidden="true" />
        <span>High</span>
      </span>
    );
  }
  if (severity === "medium") return <StatusBadge tone="warn" label="Medium" />;
  return <StatusBadge tone="info" label="Low" />;
}
