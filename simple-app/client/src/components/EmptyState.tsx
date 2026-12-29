/**
 * What a screen says when it has nothing to show.
 *
 * The audit found 29 of these written by hand across 19 files, each a
 * different shape: some a bare sentence in a muted colour, some a centred card
 * with an icon, some nothing at all. An empty screen is the first thing a new
 * customer sees on most pages, so it is the worst place for the interface to
 * look unfinished.
 *
 * ── The rule this encodes ──────────────────────────────────────────────────
 *
 * An empty state has to say three things: what would be here, why it is not,
 * and the one action that changes it. A screen that only manages the first is
 * a dead end dressed as a message. `action` is optional because a few screens
 * genuinely have no action a user can take, but if you are leaving it out,
 * check that is really true.
 */

import type { LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon?: LucideIcon;
  /** What would be here. A noun phrase, not a sentence. */
  title: string;
  /** Why it is not, and what fills it. One or two sentences. */
  body: string;
  /** The one thing to do about it. */
  action?: { label: string; to: string } | { label: string; onClick: () => void };
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        "rounded-lg border border-dashed border-border bg-card/40",
        "px-6 py-12",
        className,
      )}
    >
      {Icon && (
        <div className="mb-4 flex size-10 items-center justify-center rounded-full bg-severity-neutral-surface">
          <Icon size={18} className="text-severity-neutral" aria-hidden="true" />
        </div>
      )}
      <p className="text-title font-semibold text-foreground">{title}</p>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{body}</p>
      {action && (
        <div className="mt-5">
          {"to" in action ? (
            <Button asChild size="sm">
              <Link to={action.to}>{action.label}</Link>
            </Button>
          ) : (
            <Button size="sm" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
