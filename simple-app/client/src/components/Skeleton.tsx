/**
 * Loading placeholders, shaped like the thing they stand in for.
 *
 * The screens these replace said "Loading approvals…", "Loading patterns…" and
 * "Loading portfolio…" in muted text, centred in an empty card. That reads as
 * a finished state rather than an unfinished one: the page looks like it has
 * arrived and has nothing in it, which is the same picture an empty queue
 * gives. A placeholder the shape of a row cannot be mistaken for no rows.
 *
 * It also holds the layout still. A line of text is one line tall and the
 * content that replaces it is not, so every one of those screens jumped when
 * the query resolved. The shapes here are sized to the real rows, which is why
 * they are not a generic grey box: a placeholder of the wrong height trades a
 * jump on arrival for a jump on replacement.
 *
 * ── The shimmer, and who is told about it ─────────────────────────────────
 *
 * `.skeleton` in index.css carries the gradient and the animation, per brand
 * through `--skeleton-sheen`. It existed before this file and nothing used it.
 *
 * The blocks are `aria-hidden`, and the container is the one thing announced:
 * a `role="status"` with a single sentence. Otherwise a screen reader meets
 * eight empty divs and reads eight nothings. Reduced motion is handled in the
 * stylesheet, where the shimmer becomes a flat fill rather than a gradient
 * frozen at whatever position it started on.
 */

/** One block. Sized in the caller's units, because it mirrors real content. */
export function Skeleton({
  className = "",
  width,
  height,
}: {
  className?: string;
  width?: string | number;
  height?: string | number;
}) {
  return <div className={`skeleton ${className}`} style={{ width, height }} aria-hidden="true" />;
}

/**
 * A list row: the icon square, the two text lines, the trailing control.
 *
 * Matched to the approvals and dashboard rows, which share this geometry. The
 * widths vary per row so the block does not read as a table of identical bars,
 * which is the tell that makes a skeleton look like a broken render.
 */
function SkeletonRow({ seed }: { seed: number }) {
  // Deterministic, not random: a skeleton that reflows on every paint is worse
  // than one that repeats, and a random width cannot be screenshot-tested.
  const title = [58, 44, 66, 38, 52][seed % 5]!;
  const sub = [82, 64, 74, 56, 88][seed % 5]!;
  return (
    <div className="flex items-center gap-4 px-5 py-4 rounded-xl border border-line bg-surface-card">
      <Skeleton className="shrink-0" width={32} height={32} />
      <div className="flex-1 min-w-0 space-y-2">
        <Skeleton width={`${title}%`} height={12} />
        <Skeleton width={`${sub}%`} height={10} />
      </div>
      <Skeleton className="shrink-0" width={52} height={18} />
    </div>
  );
}

/** A card: a heading, a figure, and a couple of lines under it. */
function SkeletonCard({ seed }: { seed: number }) {
  const body = [70, 88, 62][seed % 3]!;
  return (
    <div className="px-5 py-5 rounded-xl border border-line bg-surface-card space-y-3">
      <Skeleton width={120} height={10} />
      <Skeleton width={64} height={26} />
      <Skeleton width={`${body}%`} height={10} />
    </div>
  );
}

export function SkeletonList({
  rows = 3,
  variant = "row",
  /** Said once, to whoever cannot see the shimmer. "Loading approvals", not "Loading". */
  label,
  className = "",
}: {
  rows?: number;
  variant?: "row" | "card";
  label: string;
  className?: string;
}) {
  const Shape = variant === "card" ? SkeletonCard : SkeletonRow;
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      className={`${variant === "card" ? "grid gap-3 sm:grid-cols-2" : "space-y-2"} ${className}`}
    >
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <Shape key={i} seed={i} />
      ))}
    </div>
  );
}
