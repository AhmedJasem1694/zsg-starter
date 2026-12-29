/**
 * Severity, rendered the same way everywhere it appears.
 *
 * The audit found the severity colours used in 1,368 inline hex literals and
 * rendered as at least four different badge treatments on one screen: a filled
 * pill, an outlined pill, a dot plus text, and a bare coloured word. They all
 * meant the same thing. A reader cannot learn a visual language that changes
 * between two rows of the same table.
 *
 * One component, one palette, from styles/tokens.css. The same tokens drive
 * the table row stripe and the split view rail, so a Red badge and a Red row
 * cannot be different reds.
 */

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type Severity = "RED" | "AMBER" | "GREEN" | "NEUTRAL";

/** Tolerates whatever the database holds, including empty and lower case. */
export function toSeverity(value: string | null | undefined): Severity {
  const v = String(value ?? "").trim().toUpperCase();
  return v === "RED" || v === "AMBER" || v === "GREEN" ? v : "NEUTRAL";
}

const SURFACE: Record<Severity, string> = {
  RED: "bg-severity-red-surface text-severity-red border-severity-red-border",
  AMBER: "bg-severity-amber-surface text-severity-amber border-severity-amber-border",
  GREEN: "bg-severity-green-surface text-severity-green border-severity-green-border",
  NEUTRAL: "bg-severity-neutral-surface text-severity-neutral border-severity-neutral-border",
};

/** The word a reader sees. "Neutral" is never shown; it has no finding. */
const LABEL: Record<Severity, string> = {
  RED: "Red",
  AMBER: "Amber",
  GREEN: "Green",
  NEUTRAL: "No finding",
};

export function SeverityBadge({
  severity,
  children,
  className,
}: {
  severity: Severity | string | null | undefined;
  /** Overrides the word. The colour still comes from the severity. */
  children?: React.ReactNode;
  className?: string;
}) {
  const s = toSeverity(typeof severity === "string" ? severity : severity ?? "");
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full font-semibold tabular-nums", SURFACE[s], className)}
    >
      {children ?? LABEL[s]}
    </Badge>
  );
}

/**
 * The same palette as a left rail, for a table row or a clause card.
 *
 * Exported as a class string rather than a component because the consumer is
 * usually an existing <tr> or <div> whose other classes have to survive.
 */
export const severityRail: Record<Severity, string> = {
  RED: "border-l-2 border-severity-red",
  AMBER: "border-l-2 border-severity-amber",
  GREEN: "border-l-2 border-severity-green",
  NEUTRAL: "border-l-2 border-severity-neutral",
};

/** The foreground colour alone, for a figure or an icon. */
export const severityText: Record<Severity, string> = {
  RED: "text-severity-red",
  AMBER: "text-severity-amber",
  GREEN: "text-severity-green",
  NEUTRAL: "text-severity-neutral",
};
